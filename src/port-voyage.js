// Port benefits fund voyages; commissions only pay after an offshore passage.
import { TOWNS, acceptCargo, priceAt, trade } from './town.js';
import { LEGENDS } from './legends.js';
import { PORTS } from './ports.js';
const ROUTES = {
  'port-royal': ['nassau', 'havana'], nassau: ['port-royal', 'bristol'],
  havana: ['nassau', 'cape-town'], bristol: ['havana', 'cape-town'],
  'cape-town': ['bristol', 'port-royal'],
  'hong-kong':['nagasaki','manila'], macao:['manila','batavia'], canton:['osaka','malacca'],
  nagasaki:['hong-kong','hoi-an'], osaka:['canton','manila'],
  bombay:['colombo','surat'], cochin:['malacca','bombay'], madras:['calcutta','malacca'],
  calcutta:['colombo','madras'], surat:['cochin','colombo'], colombo:['madras','cape-town'],
  batavia:['hong-kong','malacca'], malacca:['cochin','canton'], 'hoi-an':['nagasaki','manila'],
  manila:['macao','batavia'],
};
export const DRESSING_COST = 24, DRESSING_LIMIT = 3;
export function portDestination(id) { return [...PORTS, ...LEGENDS].find(p => p.id === id && TOWNS[id]) || null; }
export function commissions(id) {
  if (!Object.hasOwn(ROUTES, id)) return [];
  return ROUTES[id].map((to, i) => ({ from: id, to, kind: i ? 'freight' : 'dispatch',
    good: TOWNS[id].export, quantity: i ? 6 : 0,
    reward: i ? 240 + 6 * priceAt(id, TOWNS[id].export).buy : 110,
    title: i ? `Six crates of ${TOWNS[id].export} to ${TOWNS[to].name}` : `Sealed dispatch to ${TOWNS[to].name}` }));
}
export function acceptPortVoyage(value) {
  const active = commissions(value?.active?.from).find(c => c.to === value.active.to && c.kind === value.active.kind);
  return { dressings: Number.isFinite(value?.dressings) ? Math.max(0, Math.min(DRESSING_LIMIT, Math.floor(value.dressings))) : 0,
    completed: Number.isFinite(value?.completed) ? Math.max(0, Math.min(100000, Math.floor(value.completed))) : 0,
    active: active ? { from: active.from, to: active.to, kind: active.kind,
      sailed: Number.isFinite(value.active.sailed) ? Math.max(0, Math.min(1000, value.active.sailed)) : 0 } : null };
}
export function takeCommission(state, from, to, cargo = {}) {
  const s = acceptPortVoyage(state), offer = commissions(from).find(c => c.to === to);
  if (s.active || !offer) return null;
  if (acceptCargo(cargo)[offer.good] < offer.quantity) return null;
  return { ...s, active: { from, to, kind: offer.kind, sailed: 0 } };
}
export function voyageTrade(gold, cargo, id, good, buying, state) {
  const result = trade(gold, cargo, id, good, buying);
  const a = acceptPortVoyage(state).active;
  const offer = a && commissions(a.from).find(c => c.to === a.to);
  if (result && offer && result.cargo[offer.good] < offer.quantity) return null;
  return result;
}
export function advanceCommission(state, metres, offshore) {
  if (state.active && offshore && Number.isFinite(metres) && metres > 0)
    state.active.sailed = Math.min(1000, state.active.sailed + metres);
}
export function delivery(state, cargo, town) {
  const s = acceptPortVoyage(state), a = s.active;
  if (!a || a.to !== town || a.sailed < 1000) return null;
  const offer = commissions(a.from).find(c => c.to === town), stock = acceptCargo(cargo);
  if (stock[offer.good] < offer.quantity) return null;
  stock[offer.good] -= offer.quantity;
  return { reward: offer.reward, cargo: stock, portVoyage: { ...s, active: null, completed: s.completed + 1 } };
}
export function buyDressing(state, gold) {
  const s = acceptPortVoyage(state);
  if (!Number.isFinite(gold) || gold < DRESSING_COST || s.dressings >= DRESSING_LIMIT) return null;
  return { gold: gold - DRESSING_COST, portVoyage: { ...s, dressings: s.dressings + 1 } };
}
export function useDressing(state, hp) {
  const s = acceptPortVoyage(state);
  if (!Number.isFinite(hp) || hp <= 0 || hp >= 100 || !s.dressings) return null;
  return { hp: Math.min(100, hp + 40), portVoyage: { ...s, dressings: s.dressings - 1 } };
}
