// Port economy: deterministic daily port events, bulk trading (x1/x5/fill/empty),
// and visited-port price memory ledger. Pure: no THREE or DOM.

import { TOWNS, GOODS, CARGO_LIMIT, priceAt, acceptCargo } from './town.js';
import { unit2 } from './noise.js';

export const PORT_EVENT_KINDS = Object.freeze([
  'quiet-tide',
  'blockade-shortage',
  'harvest-glut',
  'prize-auction',
  'storm-fleet',
]);

function portHash(id = '') {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (h >>> 0) % 10007;
}

// Deterministic daily harbour event for any port.
export function portEventFor(portId, daySeed = 0) {
  const town = TOWNS[portId];
  const seed = portHash(portId) + Math.floor(daySeed) * 37;
  const r = unit2(seed * 0.73, 19.1);
  if (!town || r < 0.34) {
    return {
      kind: 'quiet-tide',
      title: 'Steady Market',
      summary: 'Ordinary harbour trade; standard yard and exchange rates.',
      buyMult: 1, sellMult: 1, prizeMult: 1, repairMult: 1, good: null,
    };
  }
  if (r < 0.54) {
    const good = town.imports?.[0] || GOODS[seed % GOODS.length];
    return {
      kind: 'blockade-shortage',
      title: `Shortage of ${good}`,
      summary: `Merchants pay +45% for ${good} until fresh convoys arrive.`,
      buyMult: 1.25, sellMult: 1.45, prizeMult: 1, repairMult: 1, good,
    };
  }
  if (r < 0.72) {
    const good = town.export || GOODS[seed % GOODS.length];
    return {
      kind: 'harvest-glut',
      title: `${good[0].toUpperCase() + good.slice(1)} Surplus`,
      summary: `Warehouses overflow with ${good} — buy 25% cheaper today.`,
      buyMult: 0.75, sellMult: 0.9, prizeMult: 1, repairMult: 1, good,
    };
  }
  if (r < 0.88) {
    return {
      kind: 'prize-auction',
      title: 'Prize Broker Auction',
      summary: 'Brokers are bidding hot — +15% on captured prize hulls.',
      buyMult: 1, sellMult: 1, prizeMult: 1.15, repairMult: 1, good: null,
    };
  }
  return {
    kind: 'storm-fleet',
    title: 'Shipwright Rush',
    summary: 'Extra timber landed at the slipway — hull & rig repairs 20% off.',
    buyMult: 1, sellMult: 1, prizeMult: 1, repairMult: 0.8, good: null,
  };
}

// Effective buy/sell price after applying any live port event.
export function effectivePriceAt(portId, good, daySeed = 0) {
  const base = priceAt(portId, good);
  if (!base) return null;
  const ev = portEventFor(portId, daySeed);
  if (ev.good && ev.good === good) {
    let buy = Math.max(4, Math.round(base.buy * ev.buyMult));
    const sell = ev.sellMult > 1
      ? Math.max(base.sell + 2, Math.round(base.sell * ev.sellMult))
      : Math.max(2, Math.min(buy - 1, Math.round(base.sell * ev.sellMult)));
    if (sell >= buy) buy = sell + 2; // strictly enforce sell < buy (no same-port gold arbitrage)
    return { buy, sell, event: ev };
  }
  return { ...base, event: ev };
}

// Atomic bulk trade: buy or sell up to `qty` crates in one click.
export function bulkTrade(gold, cargo, portId, good, buying, qty = 1, daySeed = 0, minKeep = 0) {
  const prices = effectivePriceAt(portId, good, daySeed);
  if (!prices || !Number.isFinite(gold) || gold < 0) return null;
  const stock = acceptCargo(cargo);
  const used = Object.values(stock).reduce((a, b) => a + b, 0);
  const count = Math.max(1, Math.floor(qty));

  if (buying) {
    const room = Math.max(0, CARGO_LIMIT - used);
    const affordable = Math.floor(gold / prices.buy);
    const n = Math.min(count, room, affordable);
    if (n <= 0) return null;
    stock[good] += n;
    return { gold: gold - n * prices.buy, cargo: stock, moved: n, total: n * prices.buy };
  }

  const sellable = Math.max(0, stock[good] - Math.max(0, Math.floor(minKeep)));
  const n = Math.min(count, sellable);
  if (n <= 0) return null;
  stock[good] -= n;
  return { gold: gold + n * prices.sell, cargo: stock, moved: n, total: n * prices.sell };
}

// Record a port's current prices into the captain's trade ledger.
export function recordPortMemory(memory = {}, portId, daySeed = 0) {
  if (!TOWNS[portId]) return memory;
  const entry = { name: TOWNS[portId].name, day: Math.floor(daySeed), prices: {} };
  for (const good of GOODS) entry.prices[good] = effectivePriceAt(portId, good, daySeed);
  return { ...memory, [portId]: entry };
}

// Best known profit spreads from the current port to previously visited ports.
export function bestTradeSpreads(memory = {}, currentPortId, daySeed = 0, limit = 3) {
  if (!TOWNS[currentPortId]) return [];
  const spreads = [];
  for (const good of GOODS) {
    const here = effectivePriceAt(currentPortId, good, daySeed);
    if (!here) continue;
    for (const [otherId, rec] of Object.entries(memory)) {
      if (otherId === currentPortId || !rec?.prices?.[good]) continue;
      const profit = rec.prices[good].sell - here.buy;
      if (profit >= 4) {
        spreads.push({
          good,
          buyHere: here.buy,
          sellThere: rec.prices[good].sell,
          profit,
          destId: otherId,
          destName: rec.name || otherId,
        });
      }
    }
  }
  spreads.sort((a, b) => b.profit - a.profit || a.good.localeCompare(b.good));
  return spreads.slice(0, limit);
}
