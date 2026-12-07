export const DUTIES = ['balanced', 'repair', 'recover', 'action'];

export function newVoyage() {
  return { activeSeconds: 0, duty: 'balanced', crew: { total: 5, tired: 2 },
    stores: { food: 20, water: 24, repair: 5 }, hull: .62, readiness: .7,
    mission: { status: 'active', targetAlive: true, targetResolved: false,
      playerContribution: 0, supportContribution: 0, rescued: 0,
      supportRequested: false } };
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
  const repairHands = state.duty === 'repair' ? spare : state.duty === 'balanced' ? Math.min(1, spare) : 0;
  const recoveryHands = state.duty === 'recover' ? spare
    : state.duty === 'balanced' ? Math.max(0, spare - repairHands) : 0;
  const actionHands = state.duty === 'action' ? spare : 0;
  const material = Math.min(state.stores.repair, elapsed * repairHands / 1000);
  state.stores.repair -= material;
  state.hull = Math.min(1, state.hull + material / 20);
  state.crew.tired = Math.max(0, state.crew.tired - elapsed * recoveryHands / 2000);
  state.readiness = Math.min(1, .55 + state.hull * .25
    + (state.crew.total - state.crew.tired) / 25 + actionHands * .04);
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
  state.mission.supportContribution = .25;
  updateMission(state);
  return true;
}

export function rescue(state, count = 1) {
  state.mission.rescued += Math.max(0, Math.floor(count));
  updateMission(state);
}

function updateMission(state) {
  if (state.mission.targetResolved
    && state.mission.playerContribution + state.mission.supportContribution >= .25
    && state.mission.rescued >= 2) state.mission.status = 'complete';
}

export function view(state) {
  const mission = state.mission;
  const nextAction = mission.status === 'complete' ? 'Return for the operation reward.'
    : mission.targetAlive ? 'Strike the target or command naval support.'
      : mission.rescued < 2 ? `Rescue ${2 - mission.rescued} sailors.` : 'Awaiting operation resolution.';
  return { duty: state.duty, hull: state.hull, tired: state.crew.tired,
    readiness: state.readiness, mission: mission.status,
    target: mission.targetAlive ? 'in contact' : 'resolved',
    contribution: mission.playerContribution, supportCredit: mission.supportContribution,
    rescued: mission.rescued, nextAction };
}
