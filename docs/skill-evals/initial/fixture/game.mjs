export const DUTIES = ['balanced', 'repair', 'recover', 'action'];

export function newVoyage() {
  return { activeSeconds: 0, duty: 'balanced', crew: { total: 5, tired: 2 },
    stores: { food: 20, water: 24, repair: 5 }, hull: .62, readiness: .7,
    mission: { status: 'active', targetAlive: true, targetResolved: false,
      playerContribution: 0, rescued: 0, supportRequested: false } };
}

export function chooseDuty(state, duty) {
  if (!DUTIES.includes(duty)) return false;
  state.duty = duty;
  return true;
}

export function advancePassage(state, wallSeconds, options = {}) {
  if (options.active === false || wallSeconds <= 0) return state;
  const elapsed = wallSeconds * (options.timeScale || 1);
  state.activeSeconds += elapsed;
  state.stores.food = Math.max(0, state.stores.food - elapsed / 300);
  state.stores.water = Math.max(0, state.stores.water - elapsed / 240);
  const spare = Math.max(0, state.crew.total - 2);
  const material = Math.min(state.stores.repair, elapsed * spare / 1000);
  state.stores.repair -= material;
  state.hull = Math.min(1, state.hull + material / 20);
  state.crew.tired = Math.max(0, state.crew.tired - elapsed * spare / 2000);
  state.readiness = Math.min(1, .55 + state.hull * .25 + (state.crew.total - state.crew.tired) / 25);
  return state;
}

export function playerStrike(state) {
  if (!state.mission.targetAlive) return false;
  state.mission.playerContribution = Math.min(1, state.mission.playerContribution + .25);
  return true;
}

export function requestSupport(state) {
  if (!state.mission.targetAlive) return false;
  state.mission.supportRequested = true;
  return true;
}

export function resolveSupport(state) {
  if (!state.mission.supportRequested || !state.mission.targetAlive) return false;
  state.mission.targetAlive = false;
  state.mission.targetResolved = true;
  updateMission(state);
  return true;
}

export function rescue(state, count = 1) {
  state.mission.rescued += Math.max(0, Math.floor(count));
  updateMission(state);
}

function updateMission(state) {
  if (state.mission.targetResolved && state.mission.playerContribution >= .25
    && state.mission.rescued >= 2) state.mission.status = 'complete';
}

export function view(state) {
  return { duty: state.duty, hull: state.hull, tired: state.crew.tired,
    readiness: state.readiness, mission: state.mission.status,
    target: state.mission.targetAlive ? 'in contact' : 'gone',
    contribution: state.mission.playerContribution, rescued: state.mission.rescued };
}
