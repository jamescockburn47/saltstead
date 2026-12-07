// Evidence-led captain's investigations. Findings reveal real choices; they never
// award Broken Atlas proof, XP, gold, or a generic passive modifier.
import { STORY_BY_ID } from './story-catalogue.js';

const safeId = value => typeof value === 'string' && value.length > 0 && value.length <= 80
  && !['__proto__', 'constructor', 'prototype'].includes(value) ? value : null;
const finiteLatLon = e => Number.isFinite(e.lat) && e.lat >= -90 && e.lat <= 90
  && Number.isFinite(e.lon) && e.lon >= -180 && e.lon <= 180;

export const RESEARCH_CHAINS = [
  { id: 'reckoning-drift', question: 'What correction should I carry into the next local leg?',
    requirements: ['A chip-log run', 'A celestial fix', 'The charted course for that same run'] },
  { id: 'dutchman-approach', question: 'Where and under what sky does the Dutchman make her approach?',
    requirements: ['A salvaged night-apparition log', 'A foul-night observation off the Cape'] },
  { id: 'banks-provisioning', question: 'Can the planned passage use the Grand Banks as a useful food stop?',
    requirements: ['A cod catch logged on the Banks', 'A route plan passing the Banks'] },
];
const chain = id => RESEARCH_CHAINS.find(c => c.id === id) || null;

function evidenceFor(event) {
  const id = safeId(event?.eventId);
  if (!id) return null;
  if (event.type === 'wreck-log' && event.source === 'mary-celeste'
    && event.detail === 'night-apparition')
    return { id, type: event.type, source: event.source, detail: event.detail };
  if (event.type === 'world-observation' && safeId(event.site) && STORY_BY_ID[event.site]
    && safeId(event.condition) && finiteLatLon(event))
    return { id, type: event.type, site: event.site, condition: event.condition,
      lat: event.lat, lon: event.lon };
  if (event.type === 'fishing-observation' && event.ground === 'grand-banks'
    && typeof event.species === 'string' && event.species.toLowerCase().includes('cod')
    && finiteLatLon(event) && event.lat > 42 && event.lat < 52 && event.lon > -60 && event.lon < -42)
    return { id, type: event.type, ground: event.ground, species: event.species,
      lat: event.lat, lon: event.lon };
  if (event.type === 'route-plan' && safeId(event.routeId) && Number.isFinite(event.seconds)
    && event.seconds > 0 && Array.isArray(event.passes))
    return { id, type: event.type, routeId: event.routeId, seconds: event.seconds,
      passes: [...new Set(event.passes.filter(safeId))].slice(0, 20) };
  if (event.type === 'chip-log' && safeId(event.runId) && Number.isFinite(event.distance)
    && event.distance >= 0 && Number.isFinite(event.seconds) && event.seconds > 0
    && Number.isFinite(event.heading))
    return { id, type: event.type, runId: event.runId, distance: event.distance,
      seconds: event.seconds, heading: event.heading };
  if (event.type === 'celestial-fix' && safeId(event.runId) && finiteLatLon(event))
    return { id, type: event.type, runId: event.runId, lat: event.lat, lon: event.lon };
  if (event.type === 'charted-course' && safeId(event.runId)
    && Number.isFinite(event.expectedLat) && Number.isFinite(event.expectedLon))
    return { id, type: event.type, runId: event.runId,
      expectedLat: event.expectedLat, expectedLon: event.expectedLon };
  return null;
}

export function observeEvidence(state, event) {
  const evidence = evidenceFor(event);
  if (!evidence) return { ok: false, reason: 'That event is not research evidence.' };
  if (state.research.evidence.some(e => e.id === evidence.id))
    return { ok: false, reason: 'That observation is already in the journal.' };
  state.research.evidence.push(evidence);
  if (state.research.evidence.length > 128) state.research.evidence.shift();
  return { ok: true, evidence };
}

export function selectEvidence(state, chainId, ids) {
  if (!chain(chainId)) return { ok: false, reason: 'Unknown investigation.' };
  const known = new Set(state.research.evidence.filter(e => relevantEvidence(chainId, e)).map(e => e.id));
  const selected = [...new Set(Array.isArray(ids) ? ids : [])].filter(id => known.has(id)).slice(0, 6);
  state.research.selected[chainId] = selected;
  return { ok: true, selected };
}

const chosen = (state, id) => {
  const ids = new Set(state.research.selected[id] || []);
  return state.research.evidence.filter(e => ids.has(e.id));
};
const find = (items, type) => items.find(e => e.type === type);

function dutchman(items) {
  const log = items.find(e => e.type === 'wreck-log' && e.source === 'mary-celeste'
    && e.detail === 'night-apparition');
  const sight = items.find(e => e.type === 'world-observation'
    && e.site === 'flying-dutchman' && e.condition === 'foul-night' && finiteLatLon(e));
  if (!log || !sight) return null;
  return { kind: 'legend-approach', site: 'flying-dutchman',
    destination: { lat: -34.35, lon: 18.47 }, condition: 'foul weather after nightfall',
    instruction: 'Stand off the Cape of Good Hope and keep the foul-weather night watch.' };
}

function banks(items) {
  const catchNote = items.find(e => e.type === 'fishing-observation' && e.ground === 'grand-banks'
    && e.species?.toLowerCase().includes('cod') && finiteLatLon(e));
  const route = items.find(e => e.type === 'route-plan' && e.passes?.includes('grand-banks')
    && Number.isFinite(e.seconds) && e.seconds > 0);
  if (!catchNote || !route) return null;
  return { kind: 'supply-stop', ground: 'grand-banks', waypoint: { lat: 47, lon: -52 },
    routeId: route.routeId, instruction: 'Slow on the Banks and put out a fishing party; water still needs a port.' };
}

function drift(items) {
  const log = find(items, 'chip-log'), fix = find(items, 'celestial-fix'), chart = find(items, 'charted-course');
  if (!log || !fix || !chart || log.runId !== fix.runId || log.runId !== chart.runId
    || !Number.isFinite(log.distance) || !Number.isFinite(log.seconds) || !finiteLatLon(fix)
    || !Number.isFinite(chart.expectedLat) || !Number.isFinite(chart.expectedLon)) return null;
  const northNm = (fix.lat - chart.expectedLat) * 60;
  const eastNm = (fix.lon - chart.expectedLon) * 60 * Math.cos(fix.lat * Math.PI / 180);
  const driftNm = Math.round(Math.hypot(northNm, eastNm) * 10) / 10;
  const set = Math.abs(eastNm) > Math.abs(northNm) ? (eastNm > 0 ? 'east' : 'west') : (northNm > 0 ? 'north' : 'south');
  const correction = { east: 'west', west: 'east', north: 'south', south: 'north' }[set];
  return { kind: 'navigation-finding', runId: log.runId, driftNm, set, correction,
    instruction: `Before committing the next local leg, allow ${driftNm} nautical miles ${correction} of the charted line as a starting correction for the observed ${set}ward set.` };
}

export function relevantEvidence(chainId, evidence) {
  if (chainId === 'dutchman-approach') return (evidence.type === 'wreck-log'
    && evidence.source === 'mary-celeste' && evidence.detail === 'night-apparition')
    || (evidence.type === 'world-observation' && evidence.site === 'flying-dutchman'
      && evidence.condition === 'foul-night' && finiteLatLon(evidence));
  if (chainId === 'banks-provisioning') return (evidence.type === 'fishing-observation'
    && evidence.ground === 'grand-banks' && evidence.species?.toLowerCase().includes('cod')
    && finiteLatLon(evidence)) || (evidence.type === 'route-plan'
      && evidence.passes?.includes('grand-banks') && Number.isFinite(evidence.seconds));
  if (chainId === 'reckoning-drift')
    return ['chip-log', 'celestial-fix', 'charted-course'].includes(evidence.type);
  return false;
}

const place = e => Number.isFinite(e.lat) && Number.isFinite(e.lon)
  ? ` at ${Math.abs(e.lat).toFixed(1)}°${e.lat < 0 ? 'S' : 'N'}, ${Math.abs(e.lon).toFixed(1)}°${e.lon < 0 ? 'W' : 'E'}` : '';
const figure = (value, digits = 0) => Number.isFinite(value) ? value.toFixed(digits) : 'unrecorded';
export function evidenceLabel(e) {
  if (e.type === 'wreck-log') return 'Mary Celeste log · apparition after dark';
  if (e.type === 'world-observation') return `Cape watch · ${e.condition?.replaceAll('-', ' ')}${place(e)}`;
  if (e.type === 'fishing-observation') return `${e.species} caught on the Grand Banks${place(e)}`;
  if (e.type === 'route-plan') return `Planned route ${e.routeId || 'unnamed'} · ${Number.isFinite(e.seconds) ? Math.ceil(e.seconds / 60) : 'unrecorded'} min via the Grand Banks`;
  if (e.type === 'chip-log') return `Chip log ${e.runId || 'unnamed'} · ${figure(e.distance, 1)} m over ${Number.isFinite(e.seconds) ? Math.round(e.seconds) : 'unrecorded'} sec`;
  if (e.type === 'celestial-fix') return `Observed fix ${e.runId}${place(e)}`;
  if (e.type === 'charted-course') return `Charted position ${e.runId || 'unnamed'} · ${figure(Math.abs(e.expectedLat), 1)}°${e.expectedLat < 0 ? 'S' : 'N'}, ${figure(Math.abs(e.expectedLon), 1)}°${e.expectedLon < 0 ? 'W' : 'E'}`;
  return `${e.type.replaceAll('-', ' ')} · ${e.id}`;
}

export function resolveResearch(state, chainId) {
  if (!chain(chainId)) return { ok: false, reason: 'Unknown investigation.' };
  if (state.research.findings.includes(chainId)) return { ok: false, reason: 'That finding is already resolved.' };
  const finding = findingFor(state, chainId);
  if (!finding) return { ok: false, reason: 'Those notes do not establish the required connection.' };
  state.research.findings.push(chainId);
  return { ok: true, finding: { id: chainId, ...finding } };
}

function findingFor(state, chainId) {
  const items = chosen(state, chainId);
  return chainId === 'dutchman-approach' ? dutchman(items)
    : chainId === 'banks-provisioning' ? banks(items) : drift(items);
}
export function validResearchFinding(state, chainId) {
  return !!chain(chainId) && !!findingFor(state, chainId);
}

export function researchReport(state) {
  return RESEARCH_CHAINS.map(c => {
    const resolved = state.research.findings.includes(c.id), finding = resolved ? findingFor(state, c.id) : null;
    const chosenIds = new Set(state.research.selected[c.id] || []);
    const candidates = state.research.evidence.filter(e => relevantEvidence(c.id, e))
      .map(e => ({ ...e, label: evidenceLabel(e) }))
      .sort((a, b) => Number(chosenIds.has(b.id)) - Number(chosenIds.has(a.id)));
    return { ...c, selected: [...(state.research.selected[c.id] || [])], resolved,
      candidates, finding: finding ? { id: c.id, ...finding } : null };
  });
}
