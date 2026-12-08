// Lasting mythic relics & visible ship trophies awarded alongside gold.
// Pure: no THREE or DOM.

export const MYTH_RELICS = Object.freeze({
  'kraken-figurehead': {
    id: 'kraken-figurehead',
    name: 'Kraken-Bone Figurehead',
    source: 'The Kraken / Leviathan',
    effect: 'Mounted at the bowsprit — intimidates merchantmen into faster bloodless surrender.',
  },
  'dragon-lantern': {
    id: 'dragon-lantern',
    name: 'Dragon-Scale Stern Lantern',
    source: 'Y Ddraig Goch / The Roc',
    effect: 'Blazing amber stern lantern — cuts Bermuda and storm fog gloom by 35%.',
  },
  'ryugu-pearl': {
    id: 'ryugu-pearl',
    name: 'Ryūgū Pearl Charm',
    source: 'Ryūgū-jō',
    effect: 'Luminous jade masthead pearl — eases crew wear and accelerates hull patching.',
  },
  'selkie-covenant': {
    id: 'selkie-covenant',
    name: 'Selkie Navigator’s Covenant',
    source: 'The Selkie Skerries',
    effect: 'Northern sea blessing — +10% sailing speed in fair breezes and truer helm trim.',
  },
  'dutchman-compass': {
    id: 'dutchman-compass',
    name: 'Cursed Brass Compass',
    source: 'The Flying Dutchman',
    effect: 'Steadies the needle inside the Bermuda Triangle by 70%.',
  },
  'umibozu-charm': {
    id: 'umibozu-charm',
    name: 'Sea-Monk’s Calm Charm',
    source: 'The Umibōzu',
    effect: 'Steadies the hull against heavy storm breakers and lifts crew morale.',
  },
});

export function awardRelic(relics = [], id) {
  if (!MYTH_RELICS[id]) return { relics: [...relics], added: false, relic: null };
  if (relics.includes(id)) return { relics: [...relics], added: false, relic: MYTH_RELICS[id] };
  return { relics: [...relics, id], added: true, relic: MYTH_RELICS[id] };
}

export function relicBonuses(relics = []) {
  const has = (id) => Array.isArray(relics) && relics.includes(id);
  return {
    surrenderBonus: has('kraken-figurehead') ? 0.28 : 0,
    gloomMult: has('dragon-lantern') ? 0.65 : 1.0,
    speedMult: has('selkie-covenant') ? 1.08 : 1.0,
    triangleJitterMult: has('dutchman-compass') ? 0.30 : 1.0,
    recoveryMult: has('ryugu-pearl') ? 1.25 : 1.0,
    calmBreakerMult: has('umibozu-charm') ? 0.78 : 1.0,
  };
}

export function relicSummaryLines(relics = []) {
  return (relics || [])
    .map((id) => MYTH_RELICS[id])
    .filter(Boolean)
    .map((r) => `${r.name} (${r.source}) — ${r.effect}`);
}
