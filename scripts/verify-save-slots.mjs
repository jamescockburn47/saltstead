import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { saveSlotKey } from '../src/save-storage.js';
import { snapshotSave, acceptSave } from '../src/save.js';

assert.equal(saveSlotKey(null), 'game:guest');
assert.equal(saveSlotKey({ guest: true, acct: 'ignored' }), 'game:guest');
const first = { acct: 'abc123', code: 'secret-one', token: 'token-one' };
assert.equal(saveSlotKey(first), 'game:account:abc123');
assert.equal(saveSlotKey({ ...first, code: 'changed', token: 'refreshed' }), saveSlotKey(first));
assert.notEqual(saveSlotKey(first), saveSlotKey({ acct: 'abc124' }));
for (const acct of ['', 'a'.repeat(81), 'abc:def', '../guest', null, 42, {}, ' a', 'a\n']) {
  assert.throws(() => saveSlotKey({ acct }), /valid local save identity/);
}
assert.notEqual(saveSlotKey({ acct: 'guest' }), saveSlotKey(null));
const ship = { x: 1, z: 2, yaw: 0, trim: 0.5 };
const checkpoint = snapshotSave(ship, 10, { captainName: 'Rose', shipName: 'Evening Star' });
const saved = snapshotSave(ship, 20, { captainName: 'Rose', shipName: 'Evening Star', checkpoint });
const accepted = acceptSave(saved);
assert.equal(accepted.captainName, 'Rose');
assert.equal(accepted.shipName, 'Evening Star');
assert.equal(accepted.checkpoint.captainName, 'Rose');
assert.equal(accepted.checkpoint.shipName, 'Evening Star');
assert.equal(acceptSave({ ...saved, captainName: undefined, shipName: undefined }).captainName, null);
assert.equal(acceptSave({ ...saved, captainName: {}, shipName: 123 }).shipName, null);
assert.equal(acceptSave({ ...saved, captainName: 'x'.repeat(100) }).captainName.length, 24);
assert.equal(acceptSave({ ...saved, shipName: 'x'.repeat(100) }).shipName.length, 32);
for (const path of ['src/save.js', 'src/save-storage.js']) {
  assert.ok(readFileSync(path, 'utf8').split('\n').filter(line => line.trim() && !line.trim().startsWith('//')).length <= 300, path);
}
console.log('PASS: bounded account save keys, secret independence, legacy names and checkpoint identity');
