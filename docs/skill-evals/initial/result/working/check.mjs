import assert from 'node:assert/strict';
import { advancePassage, chooseDuty, newVoyage, playerStrike, requestSupport,
  resolveSupport, rescue, view } from './game.mjs';

const runs = Object.fromEntries(['repair', 'recover', 'action'].map(duty => {
  const state = newVoyage(); assert(chooseDuty(state, duty));
  advancePassage(state, 30, { timeScale: 4 });
  assert.equal(state.activeSeconds, 120);
  return [duty, state];
}));
assert(runs.repair.hull > runs.recover.hull && runs.repair.hull > runs.action.hull,
  'repair alone improves the hull');
assert(runs.recover.crew.tired < runs.repair.crew.tired
  && runs.recover.crew.tired < runs.action.crew.tired, 'recovery alone clears fatigue');
assert(runs.action.readiness > runs.repair.readiness
  && runs.action.readiness > runs.recover.readiness, 'action duty alone raises readiness');
assert(runs.repair.stores.repair < runs.recover.stores.repair,
  'repair consumes material while recovery does not');

const paused = newVoyage(); advancePassage(paused, 120, { active: false });
assert.equal(paused.activeSeconds, 0, 'paused wall time is not active passage time');

const supported = newVoyage();
assert(requestSupport(supported)); assert(resolveSupport(supported));
assert.equal(resolveSupport(supported), false, 'the same naval resolution cannot replay');
rescue(supported, 2);
assert.equal(supported.mission.playerContribution, 0, 'fixture isolates commanded naval support');
assert.equal(view(supported).mission, 'complete', 'commanded support preserves career completion');
assert.match(view(supported).nextAction, /Return for the operation reward/);

const playerLed = newVoyage(); playerStrike(playerLed); requestSupport(playerLed);
resolveSupport(playerLed); rescue(playerLed, 2);
assert.equal(view(playerLed).mission, 'complete', 'a player broadside remains valid progress');
console.log(JSON.stringify({ duties: Object.fromEntries(Object.entries(runs).map(([k, s]) => [k, view(s)])),
  supported: view(supported) }, null, 2));
