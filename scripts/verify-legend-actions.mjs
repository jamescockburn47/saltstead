import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { updateLegendActions, resetLegendActions } from '../src/legend-actions.js';
import { cellMerchants, zoneDerelicts } from '../src/merchants.js';
import { acceptStory, storyModifiers } from '../src/story.js';
import { StoryRuntime } from '../src/story-runtime.js';
import { snapshotSave, acceptSave } from '../src/save.js';
import { diveRoll, ELDORADO_GOLD, WHALE_RAM_HULL, zoneOf } from '../src/legendfx.js';
import { SLOOP } from '../src/shipphysics.js';
function game(saved = null) {
  const g = { ship: { x: 0, z: 0, yaw: 0, trim: .5, speed: 0 }, hull: { hull: 1, rig: 1 },
    spec: SLOOP, hullDef: { berths: 4 }, crew: 4, crewExperience: 0, gold: saved?.gold || 0,
    story: acceptStory(saved?.story), won: [...(saved?.won || [])], diveCounts: { ...(saved?.diveCounts || {}) },
    lootSeed: saved?.lootSeed || 1, diveTimer: 0, expTimer: 0, anchorDown: false, crippled: false,
    selkieJoined: !!saved?.story?.completed.includes('selkie-skerries'), saves: 0, messages: [],
    v2: { lootCalls: [], loot(m) { this.lootCalls.push(m); } },
    say(text) { this.messages.push(text); }, logEvent() {}, persist() { this.saves++; },
    sufferHoling() { this.holed = true; }, keys: new Set() };
  g.storyMods = storyModifiers(g.story);
  g.storyRuntime = Object.create(StoryRuntime.prototype); g.storyRuntime.game = g;
  return g;
}
let g = game();
g.diveTimer = 1; g.diveSite = 'plate-fleet';
updateLegendActions(g, 2, null, 0);
assert.equal(g.diveTimer, 0); assert.equal(g.gold, 0); assert.equal(g.saves, 0);
g.diveTimer = 1; g.ship.speed = 1.1;
updateLegendActions(g, 2, 'plate-fleet', 0);
assert.equal(g.gold, 0, 'moving ship recalls divers before payment');
g.diveTimer = 1; g.ship.speed = 0;
updateLegendActions(g, 2, 'ryugu', 0);
assert.equal(g.gold, 0, 'a different dive site cannot finish the old dive');
g.diveTimer = 1;
updateLegendActions(g, 1, 'plate-fleet', 0);
assert.equal(g.gold, diveRoll(1, 0));
assert.deepEqual(g.story.completed, ['plate-fleet']); assert.ok(g.won.includes('plate-fleet'));
assert.equal(g.diveCounts['plate-fleet'], 1);
assert.equal(g.saves, 1, 'purse and story proof are persisted together');
const saved = acceptSave(snapshotSave(g.ship, 0, { gold: g.gold, story: g.story, won: g.won,
  lootSeed: g.lootSeed, diveCounts: g.diveCounts }));
g = game(saved); const before = g.gold;
g.diveSite = 'plate-fleet'; g.diveTimer = 1;
updateLegendActions(g, 1, 'plate-fleet', 0);
assert.equal(g.gold - before, diveRoll(2, 1), 'refresh retains depletion of that wreck');
assert.equal(g.story.xp, 100, 'repeat dive does not earn another proof or XP');
const plateGold = g.gold; g.diveSite = 'ryugu'; g.diveTimer = 1;
updateLegendActions(g, 1, 'ryugu', 0);
assert.equal(g.gold - plateGold, diveRoll(3, 0), 'Ryugu has its own undisturbed dive count');
assert.equal(g.diveCounts.ryugu, 1); assert.equal(g.diveCounts['plate-fleet'], 2);
assert.ok(g.messages.some(m => m.includes('Dragon Palace')));
g = game(); g.expTimer = 1;
updateLegendActions(g, 2, null, 0); assert.equal(g.gold, 0); assert.equal(g.expTimer, 0);
g.expTimer = 1; g.ship.speed = 2;
updateLegendActions(g, 2, 'el-dorado', 0); assert.equal(g.gold, 0);
g.expTimer = 1; g.ship.speed = 0;
updateLegendActions(g, 1, 'el-dorado', 0); assert.equal(g.gold, ELDORADO_GOLD);
assert.ok(g.story.completed.includes('el-dorado'));
g.expTimer = 1; updateLegendActions(g, 1, 'el-dorado', 0);
assert.equal(g.gold, ELDORADO_GOLD, 'expedition pays once even when a timer is replayed');
g = game(); updateLegendActions(g, .1, 'fountain-of-youth', 0);
assert.equal(g.fountainReady, true, 'healthy ship can fill casks for its first proof');
g.storyRuntime.award({ site: 'fountain-of-youth', action: 'restored' });
updateLegendActions(g, .1, 'fountain-of-youth', 0); assert.equal(g.fountainReady, false);
g.hull.hull = .5; updateLegendActions(g, .1, 'fountain-of-youth', 0); assert.equal(g.fountainReady, true);
g = game(); g.anchorDown = true;
updateLegendActions(g, 25, 'selkie-skerries', .8);
assert.equal(g.crew, 4, 'full berths do not overflow');
assert.ok(g.story.completed.includes('selkie-skerries'), 'full crew can still earn the covenant');
assert.equal(g.crewExperience, .025);
const xp = g.story.xp;
updateLegendActions(g, 30, 'selkie-skerries', .8); assert.equal(g.story.xp, xp); assert.equal(g.saves, 1);
g = game(acceptSave(snapshotSave(g.ship, 0, { story: g.story, won: g.won })));
g.anchorDown = true; updateLegendActions(g, 30, 'selkie-skerries', .8);
assert.equal(g.saves, 0, 'restored covenant does not recruit another Selkie');
g = game();
for (let i = 0; i < 130; i++) updateLegendActions(g, .1, 'white-whale', 0);
assert.equal(g.hull.hull, 1 - WHALE_RAM_HULL);
assert.ok(!g.story.completed.includes('white-whale'), 'being rammed is not an evasion proof');
g = game();
for (let i = 0; i < 130; i++) { if (i > 0 && i < 50) g.ship.z -= 1; updateLegendActions(g, .1, 'white-whale', 0); }
assert.equal(g.hull.hull, 1); assert.ok(g.story.completed.includes('white-whale'));
assert.equal(g.gold, 420); assert.equal(g.saves, 1, 'dodge pays and persists one real proof');
g = game(); const crag = zoneOf('dragons-wales');
g.ship.x = crag.x; g.ship.z = crag.z; g.dragon = { state: 'fled' }; g.dragonZone = 'roc';
updateLegendActions(g, .1, 'dragons-wales', 0); assert.equal(g.hoardReady, false);
g.dragonZone = 'dragons-wales'; updateLegendActions(g, .1, 'dragons-wales', 0); assert.equal(g.hoardReady, true);
g.storyRuntime.award({ site: 'dragons-wales', action: 'hoard' });
updateLegendActions(g, .1, 'dragons-wales', 0); assert.equal(g.hoardReady, false);
g.adventure = { active: false, battle: { status: 'won' }, keys: new Set(), ui: {} };
g.storyUI = { toggle() { this.open = !this.open; } };
g.storyRuntime.toggleJournal(); assert.equal(g.storyUI.open, true, 'completed battle object does not block the journal at sea');
g.storyUI.open = false; g.adventure.active = true;
g.storyRuntime.toggleJournal(); assert.equal(g.storyUI.open, false, 'an active boarding fight keeps the journal closed');

// A wreck can occur after the frame sampled its legend. Even a stale site id
// must not finish a party's near-expired timer at the recovery port.
for (const site of ['plate-fleet', 'ryugu', 'el-dorado']) {
  const unsafe = game(); unsafe.diveSite = site;
  unsafe[site === 'el-dorado' ? 'expTimer' : 'diveTimer'] = .01;
  updateLegendActions(unsafe, .05, site, 0);
  assert.ok(unsafe.gold > 0, 'counterexample: an uncleared timer pays against a stale zone');
  const recoveredGame = game(); recoveredGame.diveSite = site;
  recoveredGame.diveTimer = .01; recoveredGame.expTimer = .01;
  recoveredGame.boardAttempt = { id: 'quarry', elapsed: 4.99 };
  recoveredGame.storyRuntime.reset();
  recoveredGame.storyRuntime.runtime.current = { site, salvaged: true, sailed: 199 };
  resetLegendActions(recoveredGame);
  updateLegendActions(recoveredGame, .05, site, 0);
  assert.equal(recoveredGame.gold, 0); assert.deepEqual(recoveredGame.story.completed, []);
  assert.equal(recoveredGame.saves, 0); assert.equal(recoveredGame.boardAttempt, null);
  assert.equal(recoveredGame.storyRuntime.runtime.current, null);
}
const mainSource = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const wreckBody = mainSource.slice(mainSource.indexOf('  wreckShip(cause) {'), mainSource.indexOf('  findAnchorage('));
assert.ok(wreckBody.includes('resetLegendActions(this);'), 'actual wreck recovery invokes transient-state reset');

// Both deterministic spawn paths must carry provenance. Execute the actual
// salvage dispatch from Game.boardPrize, so reverting to drl-* ids fails here.
const boardBody = mainSource.slice(mainSource.indexOf('  boardPrize('), mainSource.indexOf('  rescueSurvivors('));
const dispatchStart = boardBody.indexOf("    if (prize.m.legendOrigin");
assert.ok(dispatchStart >= 0, 'salvage dispatch consumes immutable legend origin');
const dispatch = new Function('prize', boardBody.slice(dispatchStart, boardBody.indexOf('    this.merchants.strip(prize.id);')));
for (const [site, cell, cellId] of [
  ['bermuda-triangle', [-6, -3], 'm--6--3-0'],
  ['mary-celeste', [-2, -3], 'm--2--3-0'],
]) {
  const cellShip = cellMerchants(...cell).find(m => m.id === cellId);
  assert.ok(cellShip, 'known cell-spawned derelict remains in the actual table');
  for (const m of [cellShip, ...zoneDerelicts(site)]) {
    assert.equal(m.type, 'derelict'); assert.equal(m.legendOrigin, site);
    const proofGame = game(); proofGame.storyRuntime.reset();
    proofGame.storyRuntime.runtime.current = { site, salvaged: false, sailed: 0 };
    dispatch.call(proofGame, { id: m.id, m });
    assert.deepEqual(proofGame.v2.lootCalls, [m], 'actual boarding dispatches finite stores through V2 once');
    if (site === 'mary-celeste') assert.ok(proofGame.story.completed.includes(site));
    else assert.equal(proofGame.storyRuntime.runtime.current.salvaged, true);
  }
}
console.log('Legend actions verified: station/cancellation, site-bound dives and saved depletion, expedition once, healthy fountain, full-crew Selkie, whale dodge/hit, correct hoard identity, journal battle gate.');
