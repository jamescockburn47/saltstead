// Persistent career ledger and deterministic mission transition. Pure: no THREE/DOM.
import { missionsFor, missionById } from './career-missions.js';
import { policyFor } from './port-policy.js';

const HULL_ORDER = ['sloop', 'cutter', 'schooner', 'brig', 'corvette', 'frigate', 'galleon'];
const COMMISSIONS = ['active', 'suspended', 'revoked'];
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const unique = values => [...new Set(Array.isArray(values) ? values : [])];

function validHome(faction, home) {
  const category = policyFor(home)?.category;
  return category === (faction === 'navy' ? 'naval' : 'pirate');
}

export function createCareer(faction = 'pirate', home = null) {
  const side = faction === 'navy' ? 'navy' : 'pirate';
  const fallback = side === 'navy' ? 'spithead' : 'port-royal';
  return { version: 1, faction: side, home: validHome(side, home) ? home : fallback,
    standing: side === 'navy' ? 50 : 0, misconduct: [], commission: 'active',
    completed: [], progress: {}, seenEvents: [], operation: null };
}

function acceptOperation(raw, validMissionIds) {
  if (!raw || !validMissionIds.has(raw.missionId) || !['active', 'completed', 'abandoned', 'failed'].includes(raw.status)) return null;
  const point = p => p && Number.isFinite(p.x) && Number.isFinite(p.z) ? { x: p.x, z: p.z } : null;
  const origin = point(raw.origin); if (!origin) return null;
  const destinationPlace = policyFor(raw.destination?.portId)?.place;
  const destination = destinationPlace ? { portId: destinationPlace.id, name: destinationPlace.name,
    lat: destinationPlace.lat, lon: destinationPlace.lon } : null;
  if (raw.missionId === 'navy-relief-cruise' && !destination) return null;
  const spawns = Array.isArray(raw.spawns) ? raw.spawns.slice(0, 8).filter(s => s && typeof s.id === 'string'
    && typeof s.type === 'string' && typeof s.profile === 'string' && point(s)).map(s => ({
      id: s.id.slice(0, 80), type: s.type, profile: s.profile, role: String(s.role || 'target').slice(0, 24),
      x: s.x, z: s.z, yaw: Number.isFinite(s.yaw) ? s.yaw : 0,
      missionForce: s.missionForce === true, namedFlagship: s.namedFlagship === true,
      ...(Number.isFinite(s.condition?.hull) && Number.isFinite(s.condition?.rig) ? { condition: {
        hull: clamp(s.condition.hull, 0, 1), rig: clamp(s.condition.rig, 0, 1) } } : {}),
    })) : [];
  return { id: String(raw.id || raw.missionId).slice(0, 100), missionId: raw.missionId,
    status: raw.status, attempt: clamp(Number.isFinite(raw.attempt) ? Math.floor(raw.attempt) : 1, 1, 1000),
    origin: { ...origin, portId: String(raw.origin?.portId || '').slice(0, 48) },
    destination,
    failureReason: raw.status === 'failed' ? String(raw.failureReason || 'The operation subject was lost.').slice(0, 180) : '',
    spawns, resolved: unique(raw.resolved).filter(id => spawns.some(s => s.id === id)),
    proofs: Array.isArray(raw.proofs) ? raw.proofs.slice(-16).filter(p => typeof p?.type === 'string')
      .map(p => ({ type: p.type.slice(0, 40), subject: String(p.subject || '').slice(0, 80) })) : [],
    eventN: clamp(Number.isFinite(raw.eventN) ? Math.floor(raw.eventN) : 0, 0, 10000),
    metrics: {
      sailed: Math.max(0, Number(raw.metrics?.sailed) || 0), hostileContact: !!raw.metrics?.hostileContact,
      cargo: Math.max(0, Number(raw.metrics?.cargo) || 0), cargoSourceId: String(raw.metrics?.cargoSourceId || '').slice(0, 80),
      rescued: Math.max(0, Math.floor(Number(raw.metrics?.rescued) || 0)),
      defeated: unique(raw.metrics?.defeated).filter(id => spawns.some(s => s.id === id)),
      defeatCredit: Array.isArray(raw.metrics?.defeatCredit) ? raw.metrics.defeatCredit.slice(-16)
        .filter(c => c && typeof c.id === 'string' && spawns.some(s => s.id === c.id))
        .map(c => ({ id: c.id, contribution: clamp(Number(c.contribution) || 0, 0, 1),
          commandedAssistance: c.commandedAssistance === true })) : [],
      losses: unique(raw.metrics?.losses).filter(id => spawns.some(s => s.id === id)),
      reported: unique(raw.metrics?.reported).filter(v => typeof v === 'string').slice(-16),
      last: point(raw.metrics?.last),
    } };
}

export function acceptCareer(raw, faction = raw?.faction) {
  const base = createCareer(faction, raw?.home);
  if (!raw || typeof raw !== 'object') return base;
  const validMissionIds = new Set(missionsFor(base.faction).map(m => m.id));
  const completed = unique(raw.completed).filter(id => validMissionIds.has(id));
  const progress = {};
  for (const mission of missionsFor(base.faction)) {
    if (completed.includes(mission.id)) continue;
    const allowed = new Set(mission.requirements.map(r => r.key));
    const keys = unique(raw.progress?.[mission.id]).filter(key => allowed.has(key));
    if (keys.length) progress[mission.id] = keys;
  }
  const misconduct = Array.isArray(raw.misconduct) ? raw.misconduct.slice(-32)
    .filter(i => typeof i?.id === 'string' && Number.isFinite(i.points))
    .map(i => ({ id: i.id.slice(0, 80), kind: String(i.kind || 'incident').slice(0, 32),
      points: clamp(Math.floor(i.points), 1, 10) })) : [];
  const points = misconduct.reduce((sum, i) => sum + i.points, 0);
  const inferred = points >= 10 ? 'revoked' : points >= 4 ? 'suspended' : 'active';
  return { ...base, standing: clamp(Number.isFinite(raw.standing) ? Math.floor(raw.standing) : base.standing, -100, 100),
    misconduct, commission: COMMISSIONS.includes(raw.commission) && raw.commission === inferred ? raw.commission : inferred,
    completed, progress, seenEvents: unique(raw.seenEvents).filter(v => typeof v === 'string').slice(-64),
    operation: acceptOperation(raw.operation, validMissionIds) };
}

export function activeMission(career) {
  const state = acceptCareer(career);
  return missionsFor(state.faction).find(m => !state.completed.includes(m.id)) || null;
}

const INCIDENT_POINTS = { strayShot: 1, protectedDamage: 3, coerciveSeizure: 6, protectedSinking: 10, repeatedPredation: 10 };
function applyMisconduct(state, event) {
  if (state.faction !== 'navy' || event.type !== 'misconduct' || event.defensive === true) return null;
  const id = String(event.incidentId || event.eventId || '');
  const points = INCIDENT_POINTS[event.kind];
  if (!id || !points || state.misconduct.some(i => i.id === id)) return null;
  state.misconduct.push({ id: id.slice(0, 80), kind: event.kind, points });
  state.misconduct = state.misconduct.slice(-32);
  const total = state.misconduct.reduce((sum, i) => sum + i.points, 0);
  state.commission = total >= 10 ? 'revoked' : total >= 4 ? 'suspended' : 'active';
  state.standing = clamp(state.standing - points * 5, -100, 100);
  return { kind: event.kind, points, commission: state.commission };
}

export function recordCareerEvent(career, event) {
  const state = acceptCareer(career);
  if (!event || typeof event !== 'object') return { career: state, completed: null, misconduct: null };
  const misconduct = applyMisconduct(state, event);
  const eventId = typeof event.eventId === 'string' ? event.eventId.slice(0, 100) : null;
  if (!eventId || state.seenEvents.includes(eventId)) return { career: state, completed: null, misconduct };
  state.seenEvents.push(eventId); state.seenEvents = state.seenEvents.slice(-64);
  const mission = activeMission(state);
  if (!mission) return { career: state, completed: null, misconduct };
  const earned = new Set(state.progress[mission.id] || []);
  for (const requirement of mission.requirements) if (requirement.test(event, state)) earned.add(requirement.key);
  state.progress[mission.id] = [...earned];
  if (earned.size !== mission.requirements.length)
    return { career: state, completed: null, misconduct, mission, progress: [...earned] };
  delete state.progress[mission.id]; state.completed.push(mission.id);
  state.standing = clamp(state.standing + mission.reward.standing, -100, 100);
  return { career: state, completed: mission.id, mission,
    reward: { ...mission.reward }, misconduct };
}

export function careerHullAccess(career, targetId, currentId = 'sloop') {
  const state = acceptCareer(career), target = HULL_ORDER.indexOf(targetId), current = HULL_ORDER.indexOf(currentId);
  if (target < 0) return { allowed: false, reason: 'Unknown hull.', source: null };
  if (target <= Math.max(2, current)) return { allowed: true, reason: '', source: 'ordinary' };
  const required = { brig: 1, corvette: 2, frigate: 3, galleon: 5 }[targetId] || 0;
  const allowed = state.completed.length >= required;
  return { allowed, source: allowed ? 'career' : null, required,
    reason: allowed ? '' : `Complete ${required} distinct ${state.faction === 'navy' ? 'service' : 'haven'} operation${required === 1 ? '' : 's'}.` };
}

export function careerStatus(career) {
  const state = acceptCareer(career), mission = activeMission(state);
  return { ...state, active: mission ? { id: mission.id, name: mission.name, stage: mission.stage,
    briefing: mission.briefing, requirements: mission.requirements.map(r => ({ key: r.key, text: r.text,
      complete: (state.progress[mission.id] || []).includes(r.key) })) } : null,
    campaignComplete: !mission };
}

export function eligibleNavalSupport(career) {
  const state = acceptCareer(career);
  return state.faction === 'navy' && state.commission === 'active';
}

export function careerEngagement(career, targetType, innerTruce = false) {
  const state = acceptCareer(career);
  if (innerTruce) return { allowed: false, reason: 'The quay is under local truce.' };
  if (state.faction !== 'navy') return { allowed: true, reason: '' };
  const allowed = targetType === 'raider' || targetType === 'derelict';
  return { allowed, reason: allowed ? '' : 'This ship is protected by your commission.' };
}
