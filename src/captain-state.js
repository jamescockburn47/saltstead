// Captaincy's persisted ledger. Pure: no THREE, DOM, clock or storage I/O.
// Quantities stay fractional so active-sea time survives frame and save boundaries.
import { validResearchFinding } from './captain-research.js';

export const CAPTAIN_STATE_VERSION = 1;
export const ORDERS = ['balanced', 'repair', 'recover', 'action', 'fishing'];
export const STORE_RATES = Object.freeze({ food: 1 / 300, water: 1 / 240 });
export const ACTIVE_STEP = 1;

const HULL_INDEX = ['sloop', 'cutter', 'schooner', 'brig', 'corvette', 'frigate', 'galleon'];
const HULL_BERTHS = [1, 4, 8, 12, 18, 26, 36];
const REPAIR_CAPACITY = [4, 7, 12, 24, 36, 52, 72];
const finite = (v, fallback = 0) => Number.isFinite(v) ? v : fallback;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, finite(v, lo)));
const text = (v, n = 80) => typeof v === 'string' && v && !['__proto__', 'constructor', 'prototype'].includes(v)
  ? v.slice(0, n) : null;
const safeRecord = (value, normalise) => Object.fromEntries(Object.entries(value || {})
  .filter(([key]) => text(key)).slice(0, 128).map(([key, entry]) => [key, normalise(entry)]));

export function storeCapacity(hullId = 'sloop', crew = 0) {
  const i = Math.max(0, HULL_INDEX.indexOf(hullId));
  const mouthsAtBerths = HULL_BERTHS[i] + 1;
  return { food: mouthsAtBerths * 8, water: mouthsAtBerths * 10,
    repair: REPAIR_CAPACITY[i] };
}

function cleanStores(raw, capacity, defaults = { food: 0, water: 0, repair: 0 }) {
  return Object.fromEntries(['food', 'water', 'repair'].map(k => [k,
    clamp(raw?.[k], 0, capacity[k]) || (raw?.[k] === 0 ? 0 : clamp(defaults[k], 0, capacity[k]))]));
}

function cleanCatch(c) {
  const id = text(c?.id), fate = ['unassigned', 'food', 'sale'].includes(c?.fate) ? c.fate : 'unassigned';
  return id && { id, name: text(c.name, 60) || 'catch', value: Math.round(clamp(c.value, 0, 10000)),
    portions: clamp(c.portions, 0, 1000), fate };
}

function cleanEvidence(e) {
  const id = text(e?.id), type = text(e?.type, 30);
  if (!id || !type) return null;
  const out = { id, type };
  for (const key of ['source', 'detail', 'site', 'condition', 'ground', 'species', 'runId', 'routeId']) {
    const value = text(e[key], 80); if (value) out[key] = value;
  }
  for (const key of ['lat', 'lon', 'distance', 'seconds', 'heading', 'expectedLat', 'expectedLon'])
    if (Number.isFinite(e[key])) out[key] = e[key];
  if (Array.isArray(e.passes)) out.passes = e.passes.filter(v => typeof v === 'string').slice(0, 20);
  return out;
}

export function newCaptainState({ hullId = 'sloop', crew = 0 } = {}) {
  const capacity = storeCapacity(hullId, crew), mouths = Math.max(1, crew + 1);
  return {
    version: CAPTAIN_STATE_VERSION,
    stores: { food: Math.min(capacity.food, mouths * 7),
      water: Math.min(capacity.water, mouths * 8.75), repair: capacity.repair },
    crew: { tired: 0, wounded: 0 }, order: 'balanced',
    clock: { totalActiveSeconds: 0, stepRemainder: 0 },
    shortage: { foodSeconds: 0, waterSeconds: 0 },
    distress: { status: 'none' },
    work: { fishingSeconds: 0, catchSequence: 0 }, catches: [],
    receipts: {}, purchases: [], lootClaims: [], seaSpends: [],
    provenance: { sea: { food: 0, water: 0, repair: 0 } },
    research: { evidence: [], selected: {}, findings: [] },
  };
}

export function acceptCaptainState(raw, { hullId = 'sloop', crew = 0 } = {}) {
  const fresh = newCaptainState({ hullId, crew });
  if (!raw || typeof raw !== 'object') return fresh;
  const capacity = storeCapacity(hullId, crew), headcount = Math.max(0, Math.round(finite(crew)));
  const catches = Array.isArray(raw.catches) ? raw.catches.map(cleanCatch).filter(Boolean).slice(-128) : [];
  const evidence = Array.isArray(raw.research?.evidence)
    ? raw.research.evidence.map(cleanEvidence).filter(Boolean).slice(-128) : [];
  const evidenceIds = new Set(evidence.map(e => e.id));
  const selected = safeRecord(raw.research?.selected, ids => Array.isArray(ids)
    ? [...new Set(ids.filter(id => typeof id === 'string' && evidenceIds.has(id)))].slice(0, 6) : []);
  const research = { evidence, selected, findings: [] };
  research.findings = [...new Set((Array.isArray(raw.research?.findings) ? raw.research.findings : [])
    .map(v => text(v)).filter(Boolean))].filter(id => validResearchFinding({ research }, id)).slice(-32);
  return {
    version: CAPTAIN_STATE_VERSION,
    stores: cleanStores(raw.stores, capacity),
    crew: { wounded: clamp(raw.crew?.wounded, 0, headcount),
      tired: clamp(raw.crew?.tired, 0, Math.max(0, headcount - clamp(raw.crew?.wounded, 0, headcount))) },
    order: ORDERS.includes(raw.order) ? raw.order : 'balanced',
    clock: { totalActiveSeconds: Math.max(0, finite(raw.clock?.totalActiveSeconds)),
      stepRemainder: clamp(raw.clock?.stepRemainder, 0, ACTIVE_STEP - Number.EPSILON) },
    shortage: { foodSeconds: Math.max(0, finite(raw.shortage?.foodSeconds)),
      waterSeconds: Math.max(0, finite(raw.shortage?.waterSeconds)) },
    distress: { status: ['none', 'awaiting-assistance', 'assisted'].includes(raw.distress?.status)
      ? raw.distress.status : 'none' },
    work: { fishingSeconds: Math.max(0, finite(raw.work?.fishingSeconds)),
      catchSequence: Math.max(0, Math.round(finite(raw.work?.catchSequence))) },
    catches,
    receipts: safeRecord(raw.receipts, entry => cleanStores(entry, { food: 1e9, water: 1e9, repair: 1e9 })),
    purchases: [...new Set((Array.isArray(raw.purchases) ? raw.purchases : []).map(v => text(v)).filter(Boolean))].slice(-128),
    lootClaims: [...new Set((Array.isArray(raw.lootClaims) ? raw.lootClaims : []).map(v => text(v)).filter(Boolean))].slice(-128),
    seaSpends: [...new Set((Array.isArray(raw.seaSpends) ? raw.seaSpends : []).map(v => text(v)).filter(Boolean))].slice(-128),
    provenance: { sea: Object.fromEntries(['food', 'water', 'repair'].map(k => [k,
      clamp(raw.provenance?.sea?.[k], 0, cleanStores(raw.stores, capacity)[k])])) },
    research,
  };
}
