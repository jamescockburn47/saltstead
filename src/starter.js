// First voyage ledger. Rewards and stage changes are one synchronous transition.
import { dxWrap } from './earth.js';

const STAGES = ['harbour', 'trial', 'return', 'upgrade', 'done'];
const point = p => p && [p.x, p.z].every(Number.isFinite) ? { x: p.x, z: p.z } : null;
export const starterDistance = (a, b) => Math.hypot(dxWrap(a.x, b.x), b.z - a.z);
export function acceptStarter(raw) {
  if (!raw || !STAGES.includes(raw.stage)) return null;
  const origin = point(raw.origin), buoy = point(raw.buoy);
  const stage = ['trial', 'return'].includes(raw.stage) && (!origin || !buoy) ? 'harbour' : raw.stage;
  return { stage, harbour: typeof raw.harbour === 'string' ? raw.harbour.slice(0, 48) : null,
    welcomed: !!raw.welcomed || ['trial', 'return', 'upgrade', 'done'].includes(stage),
    origin, buoy, travelled: Number.isFinite(raw.travelled) ? Math.max(0, Math.min(10000, raw.travelled)) : 0 };
}
export function initialiseStarter(raw, hull, crew) {
  const state = acceptStarter(raw);
  return { starter: state || acceptStarter({ stage: hull === 'sloop' ? 'harbour' : 'done' }),
    crew: !state && crew < 1 ? 1 : crew, migrated: !state };
}
export function beginStarter(state, harbour, trial) {
  if (state.stage !== 'harbour' || !trial) return null;
  const gold = state.welcomed ? 0 : 150;
  Object.assign(state, { stage: 'trial', welcomed: true, harbour,
    origin: point(trial.origin), buoy: point(trial.buoy), travelled: 0 });
  return { gold };
}
export function sailStarter(state, position, metres, dt, underway) {
  if (!['trial', 'return'].includes(state.stage)) return false;
  // Reject teleports and implausible frame jumps; idle positions never earn distance.
  if (underway && Number.isFinite(metres) && metres >= 0 && dt > 0 && dt <= 0.1 && metres <= 35 * dt)
    state.travelled = Math.min(10000, state.travelled + metres);
  if (state.stage !== 'trial' || state.travelled < 250 || starterDistance(position, state.buoy) > 65) return false;
  state.stage = 'return'; state.travelled = 0;
  return true;
}
export function finishStarterTrial(state, harbour, position) {
  if (state.stage !== 'return' || state.harbour !== harbour || state.travelled < 250
    || starterDistance(position, state.origin) > 120) return null;
  state.stage = 'upgrade'; state.travelled = 0;
  return { gold: 150 };
}
export function starterCredit(state, hull) {
  return state?.stage === 'upgrade' && hull === 'sloop' ? 900 : 0;
}
export function completeStarter(state, hull) {
  if (!state || state.stage === 'done' || hull === 'sloop') return false;
  state.stage = 'done'; state.travelled = 0;
  return true;
}
