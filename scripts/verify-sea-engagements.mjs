import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyNpcShot, applyNpcShotToMerchant, chooseEngagementTarget, npcBroadside,
  ambientHunterProfile, updateSeaEngagements, SEA_ENGAGEMENT_LIMITS } from '../src/sea-engagements.js';

const op = 'navy-convoy-command:1:spithead';
const ship = (id, role, type, x, z, yaw = 0) => ({ id: `${op}:${id}:0`, role, type,
  profile: type === 'raider' ? 'raider-brig' : type === 'navy' ? 'navy-patrol' : 'coaster',
  missionForce: true, x, z, yaw, speed: 3, condition: { hull: 1, rig: 1 } });
const raider = ship('hostile', 'hostile', 'raider', 0, 0);
const escort = ship('escort', 'escort', 'trader', 120, 0);
const secondEscort = { ...ship('escort', 'escort', 'trader', 240, 0), id: `${op}:escort:1` };
const live = new Map([[raider.id, { m: raider, dmg: raider.condition, sinkT: null }],
  [escort.id, { m: escort, dmg: escort.condition, sinkT: null }],
  [secondEscort.id, { m: secondEscort, dmg: secondEscort.condition, sinkT: null }]]);
assert.equal(chooseEngagementTarget(raider, live).id, escort.id, 'mission hostile chooses the closest real escort');
assert.equal(chooseEngagementTarget({ ...raider, missionForce: false }, live), null, 'ordinary traffic gains no global war');
assert.equal(chooseEngagementTarget(raider, live, { x: 80, z: 0 }).kind, 'player',
  'an explicitly hostile mission rival threatens the player despite matching colours');
assert.equal(chooseEngagementTarget(raider, live, { x: 180, z: 0 }).id, escort.id,
  'the same hostile chooses a closer protected escort');
const navy = ship('guard', 'guard', 'navy', 0, 0);
assert.equal(chooseEngagementTarget(navy, new Map([[navy.id, { m: navy, sinkT: null }],
  [escort.id, { m: escort, sinkT: null }]])), null, 'navy never attacks a protected merchant');

const cutterBroadside = npcBroadside(1, 40, 0);
const brigBroadside = npcBroadside(3, 40, 0);
assert.equal(cutterBroadside.shots.length, 1, 'a one-gun cutter throws one ball');
assert.equal(brigBroadside.shots.length, 3, 'a three-gun brig throws three independently rolled balls');
assert.deepEqual(brigBroadside.shots[0], cutterBroadside.shots[0],
  'gun count extends the same deterministic broadside rather than changing its first ball');
assert.equal(npcBroadside(99, 10, 0).shots.length, 4, 'NPC broadsides remain bounded');
const lowDamage = { hull: 1, rig: 1 };
applyNpcShot(lowDamage, 'round');
assert(lowDamage.hull > .8 && lowDamage.hull < 1,
  'individual NPC balls are retuned below player-shot damage before gun-count scaling');
const ledgerEntry = { m: { condition: { hull: .1, rig: 1 } }, dmg: { hull: .1, rig: 1 }, sinkT: null };
const ledger = { live: new Map([['victim', ledgerEntry]]), startSinking(id, entry) {
  assert.equal(id, 'victim'); entry.sinkT = 0;
} };
assert.equal(applyNpcShotToMerchant(ledger, 'victim', 'round').sinking, true,
  'shared NPC shot helper uses the real merchant sinking path');

function openingBroadside(profile) {
  const attacker = { ...raider, id: `${op}:hostile:gun-test`, profile, condition: { hull: 1, rig: 1 } };
  const victim = { ...escort, id: `${op}:escort:gun-test`, condition: { hull: 1, rig: 1 } };
  const entries = new Map([[attacker.id, { m: attacker, dmg: attacker.condition, sinkT: null }],
    [victim.id, { m: victim, dmg: victim.condition, sinkT: null }]]);
  let balls = 0;
  const game = { merchants: { live: entries, setSupportIntent() {}, startSinking(_id, entry) { entry.sinkT = 0; } },
    ship: { x: 5000, z: 5000 }, hull: { hull: 1, rig: 1 }, shotSeed: 1,
    v2: { canAttack: () => true }, combatFx: { fire() { balls++; } }, say() {} };
  for (let i = 0; i < 20 && balls === 0; i++) updateSeaEngagements(game, .25);
  return { balls, damage: 1 - victim.condition.hull };
}
const cutterFire = openingBroadside('pirate-cutter'), brigFire = openingBroadside('raider-brig');
assert.equal(cutterFire.balls, 1); assert.equal(brigFire.balls, 3,
  'actual mission update uses declared gun count for its bounded broadside');
assert(brigFire.damage > cutterFire.damage && brigFire.damage < .5,
  'three-gun broadside is stronger while the retuned opening damage remains bounded');
assert.equal(ambientHunterProfile('navy', 'cutter'), 'navy-patrol');
assert.equal(ambientHunterProfile('raider', 'sloop'), 'pirate-cutter');
assert.equal(ambientHunterProfile('navy', 'brig'), 'navy-corvette');
assert.equal(ambientHunterProfile('raider', 'frigate'), 'raider-brig');

let visuals = 0, intents = 0, messages = 0;
const g = { merchants: { live,
  setSupportIntent(id, intent) { if (id === raider.id && intent?.target === escort) intents++; },
  startSinking(id, entry) { entry.sinkT = 0; } },
  ship: { x: 5000, z: 5000 }, faction: 'navy', shotSeed: 1,
  v2: { canAttack: () => true }, combatFx: { fire() { visuals++; } }, say() { messages++; } };
updateSeaEngagements(g, 100);
assert.equal(visuals, 0, 'a suspended frame cannot skip the initial gun-running delay');
for (let i = 0; i < 1000 && live.get(escort.id).sinkT === null; i++) updateSeaEngagements(g, .25);
assert(visuals > 0 && escort.condition.hull < 1 && intents > 0,
  'real pursuit, visible fire and actual damage all occur');
assert.equal(live.get(escort.id).sinkT, 0, 'mission fire can sink an escort hull');
assert.equal(messages, 1, 'the loss is visible once');

const barred = { ...g, seaEngagementState: null, v2: { canAttack: () => false } };
live.get(escort.id).sinkT = null; live.get(escort.id).m.condition = { hull: 1, rig: 1 };
live.get(escort.id).dmg = live.get(escort.id).m.condition; visuals = 0; intents = 0;
for (let i = 0; i < 100; i++) updateSeaEngagements(barred, .25);
assert.equal(visuals, 0, 'harbour policy blocks fire'); assert.equal(intents, 0, 'truce also blocks hostile pursuit orders');

const rival = { ...raider, id: `${op}:hostile:9`, x: 0, z: 0, yaw: 0 };
let wounded = 0;
const playerFight = { merchants: { live: new Map([[rival.id, { m: rival, dmg: rival.condition, sinkT: null }]]),
  setSupportIntent() {}, applyShotTo() { throw new Error('player shot routed to merchant ledger'); } },
  ship: { x: 100, z: 0 }, faction: 'pirate', hull: { hull: 1, rig: 1 }, storyMods: { rigDamage: .5 },
  captaincy: { takeWounds(n) { wounded += n; } }, shotSeed: 3,
  v2: { canAttack: () => true }, combatFx: { fire() {} }, say() {} };
for (let i = 0; i < 120 && playerFight.hull.hull === 1 && playerFight.hull.rig === 1; i++)
  updateSeaEngagements(playerFight, .25);
assert(playerFight.hull.hull < 1 || playerFight.hull.rig < 1, 'same-colour mission rival deals actual player damage');
assert(wounded > 0, 'mission broadside updates captain wounds');

assert.equal(SEA_ENGAGEMENT_LIMITS.maxShotsPerStep, 4);
assert.equal(SEA_ENGAGEMENT_LIMITS.maxGunsPerBroadside, 4);
assert(readFileSync(new URL('../src/sea-engagements.js', import.meta.url), 'utf8').split('\n').length <= 300);
console.log('Sea engagements: mission targeting, merchant protection, bounded reload, truce, visuals and real escort loss pass.');
