import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SignalRuntime, acceptSignalState } from '../src/signal-runtime.js';
import { signalMethod, chooseRecipient, legalHostile, recipientChoices, targetChoices } from '../src/signal-rules.js';
import { canSupportTarget, signalAnswer } from '../src/faction.js';
import { WORLD_W, wrapX } from '../src/earth.js';

const player = { x: 0, z: 0, yaw: 0, speed: 0 };
const patrol = { id: 'patrol-7', type: 'navy', profile: 'navy-patrol', name: 'HMS Lynx',
  x: 600, z: 0, yaw: 0, speed: 0, observed: true, observedAt: 0, visible: true, lineClear: true };
const pirate = { id: 'raider-2', type: 'raider', profile: 'pirate-cutter',
  x: 900, z: 0, observed: true, visible: true, lineClear: true, hostile: true };

assert.equal(signalMethod({ daylight: true, visibility: 1 }), 'flags');
assert.equal(signalMethod({ daylight: false, visibility: 1 }), 'lanterns');
assert.equal(signalMethod({ daylight: true, visibility: .1 }), 'gun');
assert.equal(chooseRecipient([patrol], 'assistance', player, { daylight: true, now: 1 }).id, patrol.id);
assert.equal(chooseRecipient([{ ...patrol, observed: false }], 'assistance', player, { daylight: true }), null);
assert.equal(chooseRecipient([{ ...patrol, x: 5000 }], 'assistance', player, { daylight: true }), null);
assert.equal(chooseRecipient([{ ...patrol, lineClear: false }], 'assistance', player, { daylight: true }), null);
assert.equal(chooseRecipient([{ ...patrol, lineClear: false }], 'assistance', player, { visibility: .1 }), null);
const seamPlayer = { ...player, x: WORLD_W / 2 - 5 };
assert.equal(chooseRecipient([{ ...patrol, x: wrapX(seamPlayer.x + 20) }], 'assistance', seamPlayer,
  { daylight: true, now: 1 }).id, patrol.id, 'signals use the short distance across the world seam');
assert.equal(legalHostile({ ...pirate, type: 'trader' }), false);
assert.equal(legalHostile(pirate, { innerTruce: true }), false);
assert.equal(canSupportTarget({ ...pirate, observed: true }), true);
assert.equal(canSupportTarget({ type: 'trader', observed: true }), false);
assert.deepEqual(signalAnswer([patrol], 0, 0, 3200, 1), { converge: ['patrol-7'], spawn: false });

const fartherPatrol = { ...patrol, id: 'patrol-9', name: 'HMS Resolve', x: 800 };
const fartherPirate = { ...pirate, id: 'raider-9', name: 'Black Gull', x: 1100 };
assert.deepEqual(recipientChoices([fartherPatrol, patrol], 'assistance', player,
  { daylight: true, now: 1 }).map(c => c.id), [patrol.id, fartherPatrol.id],
'recipient choices expose every eligible observed ship in deterministic range order');
assert.deepEqual(targetChoices([fartherPirate, pirate], player, { innerTruce: false }).map(c => c.id),
  [pirate.id, fartherPirate.id], 'target choices expose every lawful observed hostile');
assert.equal(chooseRecipient([patrol, fartherPatrol], 'assistance', player,
  { daylight: true, recipientId: fartherPatrol.id }).id, fartherPatrol.id,
'an explicit recipient is honoured instead of silently choosing the nearest');

let contacts = [patrol, pirate];
const intents = new Map();
const rt = new SignalRuntime({
  contacts: () => contacts, player: () => player,
  setIntent: (id, intent) => intent ? intents.set(id, intent) : intents.delete(id),
  eligibleSupport: () => true,
  canEngage: (_ship, target) => canSupportTarget({ ...target, observed: true }),
});
const selectable = new SignalRuntime({ contacts: () => [patrol, fartherPatrol, pirate, fartherPirate],
  player: () => player, eligibleSupport: () => true, canEngage: () => true });
assert.deepEqual(selectable.recipientOptions('assistance', { daylight: true }).map(c => c.id),
  [patrol.id, fartherPatrol.id]);
assert.deepEqual(selectable.targetOptions({ daylight: true }).map(c => c.id),
  [pirate.id, fartherPirate.id]);
const chosenAction = selectable.actions({ daylight: true, recipientId: fartherPatrol.id,
  targetId: fartherPirate.id }).find(a => a.id === 'assistance');
assert.equal(chosenAction.enabled, true); assert.equal(chosenAction.recipient.id, fartherPatrol.id);
assert.equal(chosenAction.target.id, fartherPirate.id);
assert.equal(selectable.request('assistance', { daylight: true, recipientId: fartherPatrol.id,
  targetId: fartherPirate.id }).recipientId, fartherPatrol.id);
selectable.cancel();
const noTarget = selectable.actions({ daylight: true, recipientId: patrol.id })
  .find(a => a.id === 'assistance');
assert.equal(noTarget.enabled, false); assert.match(noTarget.reason, /lawful hostile/i,
  'disabled assistance explains the missing target');
const noRecipient = new SignalRuntime({ contacts: () => [pirate], player: () => player });
const disabledMeeting = noRecipient.actions({ daylight: true }).find(a => a.id === 'meeting');
assert.equal(disabledMeeting.enabled, false); assert.match(disabledMeeting.reason, /ship.*receive/i,
  'disabled requests explain the missing recipient');
assert.equal(rt.request('assistance', { daylight: true, targetId: pirate.id }).ok, true);
assert.equal(rt.request('meeting', { daylight: true }).ok, false, 'a second signal cannot orphan the first responder');
for (let i = 0; i < 10; i++) rt.update(.25, { daylight: true });
assert.equal(intents.get(patrol.id).mode, 'pursue');
assert.equal(intents.get(patrol.id).target.id, pirate.id);
contacts = [patrol];
rt.update(.25, { daylight: true });
assert.equal(rt.view(), null, 'lost target ends assistance');
assert.equal(intents.has(patrol.id), false, 'lost target clears orders');

const hidden = new SignalRuntime({ contacts: () => [{ ...patrol, observed: false }], player: () => player });
assert.equal(hidden.request('assistance', { targetId: pirate.id }).ok, false);
const noStanding = new SignalRuntime({ contacts: () => [patrol], player: () => player,
  eligibleSupport: () => false });
assert.equal(noStanding.request('meeting').ok, false);

const donor = { id: 'stores-4', type: 'navy', profile: 'navy-storeship', name: 'HMS Bounty',
  x: 10, z: 0, yaw: 0, speed: 0, observed: true, visible: true, lineClear: true,
  stocks: { food: 4, water: 6, repair: 2 } };
contacts = [donor];
const received = { food: 0, water: 0, repair: 0 };
const seenPayload = {};
const receiveSupplies = (payload, id) => {
  const accepted = {};
  for (const kind of Object.keys(received)) {
    accepted[kind] = Math.max(0, payload[kind] - (seenPayload[kind] || 0));
    received[kind] += accepted[kind]; seenPayload[kind] = payload[kind];
  }
  return { ok: true, accepted, message: id };
};
const supplyIntents = new Map();
const supply = new SignalRuntime({ contacts: () => contacts, player: () => player,
  receiveSupplies, setIntent: (id, intent) => intent ? supplyIntents.set(id, intent) : supplyIntents.delete(id) });
assert.equal(supply.request('provisions', { daylight: true }).ok, true, 'supply needs no enemy');
for (let i = 0; i < 120 && supply.view(); i++) supply.update(.25, { daylight: true });
assert.deepEqual(received, donor.stocks, 'slow transfer is finite and exact');
assert.deepEqual(supply.snapshot().claims[donor.id], { food: 0, water: 0, repair: 0 });
assert.equal(supplyIntents.has(donor.id), false);
const restored = new SignalRuntime({ contacts: () => contacts, player: () => player, receiveSupplies }, supply.snapshot());
assert.equal(restored.request('provisions', { daylight: true }).ok, false, 'reload cannot duplicate donor stores');
assert.deepEqual(received, donor.stocks, 'reload cannot duplicate captain receipt');

const boundedDonor = { ...donor, id: 'stores-bounded', stocks: { food: 4, water: 4, repair: 1 } };
let boundedAccepted = 0;
const bounded = new SignalRuntime({ contacts: () => [boundedDonor], player: () => player,
  receiveSupplies: (payload) => {
    const accepted = { ...payload }; boundedAccepted += Object.values(accepted).reduce((a, b) => a + b, 0);
    return { ok: true, accepted };
  } });
bounded.request('provisions', { daylight: true });
for (let i = 0; i < 8; i++) bounded.update(.25, { daylight: true });
bounded.update(100, { daylight: true });
assert.equal(boundedAccepted, 0, 'a suspended frame cannot skip the slow alongside transfer');

const dirty = acceptSignalState({ active: { kind: 'provisions', method: 'magic', recipientId: 'stores-4',
  phase: 'transferring' }, claims: { 'stores-4': { food: Infinity, water: -2, repair: 999 },
  '__proto__': { food: 999 } }, offered: null });
assert.equal(dirty.active, null); assert.deepEqual(dirty.claims['stores-4'], { food: 0, water: 0, repair: 999 });
const forgedReceived = { food: 0, water: 0, repair: 0 };
const forged = new SignalRuntime({ contacts: () => [{ ...donor, stocks: { food: 0, water: 0, repair: 0 } }],
  player: () => player, receiveSupplies: payload => { forgedReceived.food += payload.food; return { ok: true, accepted: payload }; } },
{ claims: { [donor.id]: { food: 999, water: 999, repair: 999 } }, offered: {} });
assert.equal(forged.request('provisions', { daylight: true }).ok, false, 'a forged save cannot exceed the actual donor ledger');
assert.equal(forgedReceived.food, 0);

const fog = new SignalRuntime({ contacts: () => [{ ...patrol, x: 70, visible: false }], player: () => player,
  setIntent: (id, intent) => intent ? intents.set(id, intent) : intents.delete(id) });
assert.equal(fog.request('meeting', { daylight: true, visibility: .1 }).phase, 'attention');
fog.update(5, { visibility: .1 });
assert.equal(fog.view().phase, 'attention', 'gun attracts attention but conveys no detailed request');

// F13 regression check 1: full lockers finish cleanly instead of wedging in 'transferring'.
{
  const fullDonor = { ...donor, id: 'stores-full', stocks: { food: 10, water: 10, repair: 4 } };
  const fullRt = new SignalRuntime({ contacts: () => [fullDonor], player: () => player,
    receiveSupplies: () => ({ ok: false, accepted: { food: 0, water: 0, repair: 0 }, message: 'Lockers full' }),
    setIntent: () => {} });
  fullRt.request('provisions', { daylight: true });
  for (let i = 0; i < 40 && fullRt.view(); i++) fullRt.update(.25, { daylight: true });
  assert.equal(fullRt.view(), null, 'full lockers complete transfer cleanly instead of wedging forever');
}

// F13 regression check 2: cancelling after partial transfer and resuming transfers immediately on next 2s tick.
{
  const resumeDonor = { ...donor, id: 'stores-resume', stocks: { food: 14, water: 14, repair: 4 } };
  const seen = { food: 0, water: 0, repair: 0 };
  let totalGot = 0;
  const resumeRt = new SignalRuntime({ contacts: () => [resumeDonor], player: () => player,
    receiveSupplies: (payload) => {
      const accepted = {};
      for (const k of ['food', 'water', 'repair']) {
        accepted[k] = Math.max(0, payload[k] - seen[k]);
        seen[k] = Math.max(seen[k], payload[k]);
        totalGot += accepted[k];
      }
      return { ok: true, accepted };
    }, setIntent: () => {} });
  resumeRt.request('provisions', { daylight: true });
  for (let i = 0; i < 48; i++) resumeRt.update(.25, { daylight: true }); // 12s -> takes 10 food etc.
  const beforeCancel = totalGot;
  assert(beforeCancel >= 10, 'initial partial transfer moved stores');
  resumeRt.cancel();
  resumeRt.request('provisions', { daylight: true });
  for (let i = 0; i < 18; i++) resumeRt.update(.25, { daylight: true }); // 2s ack + 2.5s transfer
  assert(totalGot > beforeCancel, 'resumed transfer moves stores within 1 tick instead of stalling 10+ s');
}

for (const file of ['signal-rules.js', 'signal-runtime.js', 'signal-ui.js']) {
  assert(readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8').split('\n').length <= 300, `${file} line cap`);
}
console.log('Signals: observed recipients, period methods, no fog/land knowledge, lawful pursuit, finite physical transfer and persistence pass.');
