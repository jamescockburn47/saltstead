// Named tavern recruits with period roles and bounded shipboard traits.
// Pure: no THREE or DOM.

import { unit2 } from './noise.js';

const FIRST_NAMES = [
  'Barnaby', 'Nora', 'Toby', 'Piet', 'Maren', 'Callum',
  'Diego', 'Maeve', 'Soren', 'Clara', 'Hector', 'Faye',
  'Gideon', 'Ines', 'Bram', 'Alistair', 'Koji', 'Zara',
];
const LAST_NAMES = [
  'Flint', 'Vance', 'Marsh', 'van Dijk', 'Olsen', 'Kerr',
  'Salazar', 'Byrne', 'Hawke', 'Trelawney', 'Mercer', 'Quill',
  'Drake', 'Reyes', 'Bramwell', 'Mori', 'Galloway', 'Roux',
];

export const RECRUIT_ROLES = Object.freeze([
  {
    id: 'gunner',
    title: 'Veteran Gunner',
    cost: 48,
    blurb: 'Faster cannon loading and steadier gun crews.',
    reloadMult: 0.94,
    wearMult: 1,
    helmBonus: 0,
  },
  {
    id: 'bosun',
    title: 'Steady Bosun',
    cost: 44,
    blurb: 'Keeps seams tight and rigging sound under heavy canvas.',
    reloadMult: 1,
    wearMult: 0.88,
    helmBonus: 0,
  },
  {
    id: 'lookout',
    title: 'Sharp Lookout',
    cost: 40,
    blurb: 'Reads sails, shoals, and weather shifts early.',
    reloadMult: 1,
    wearMult: 1,
    helmBonus: 0.08,
  },
  {
    id: 'helmsman',
    title: 'Able Helmsman',
    cost: 42,
    blurb: 'Holds tighter windward boards on chart passages.',
    reloadMult: 1,
    wearMult: 1,
    helmBonus: 0.14,
  },
  {
    id: 'greenhand',
    title: 'Eager Greenhand',
    cost: 22,
    blurb: 'Cheap wage and quick legs; learns fast under fire.',
    reloadMult: 1,
    wearMult: 1,
    helmBonus: 0,
  },
]);

function strHash(s = '') {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) % 100000;
}

// Deterministic 3-sailor tavern muster for a port and day.
export function tavernRoster(portId = 'port-royal', daySeed = 0) {
  const base = strHash(portId) + Math.floor(daySeed) * 53;
  const out = [];
  const usedRoles = new Set();
  for (let i = 0; i < 3; i++) {
    const f = FIRST_NAMES[Math.floor(unit2(base + i * 17, 3.7) * FIRST_NAMES.length)];
    const l = LAST_NAMES[Math.floor(unit2(base + i * 29, 11.3) * LAST_NAMES.length)];
    let roleIdx = Math.floor(unit2(base + i * 43, 23.9) * RECRUIT_ROLES.length);
    while (usedRoles.has(roleIdx)) roleIdx = (roleIdx + 1) % RECRUIT_ROLES.length;
    usedRoles.add(roleIdx);
    const role = RECRUIT_ROLES[roleIdx];
    out.push({
      id: `rec-${portId}-${Math.floor(daySeed)}-${i}`,
      name: `${f} ${l}`,
      role: role.id,
      title: role.title,
      cost: role.cost,
      blurb: role.blurb,
    });
  }
  return out;
}

// Aggregate bounded bonuses from hired specialist recruits (safe caps).
export function rosterBonuses(traits = []) {
  let reloadMult = 1;
  let wearMult = 1;
  let helmBonus = 0;
  for (const id of traits || []) {
    const r = RECRUIT_ROLES.find((x) => x.id === id);
    if (!r) continue;
    reloadMult *= r.reloadMult;
    wearMult *= r.wearMult;
    helmBonus += r.helmBonus;
  }
  return {
    reloadMult: Math.max(0.76, reloadMult),
    wearMult: Math.max(0.68, wearMult),
    helmBonus: Math.min(0.45, helmBonus),
  };
}
