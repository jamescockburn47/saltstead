import assert from 'node:assert/strict';
import { advancePassage, chooseDuty, newVoyage, requestSupport, resolveSupport, rescue, view } from './game.mjs';

const voyage = newVoyage();
assert(chooseDuty(voyage, 'repair'));
assert.equal(view(voyage).duty, 'repair');
advancePassage(voyage, 30, { timeScale: 4 });
assert.equal(voyage.activeSeconds, 120);
assert(voyage.hull > .62);
assert(requestSupport(voyage));
assert(resolveSupport(voyage));
rescue(voyage, 2);
assert.equal(view(voyage).target, 'gone');
console.log('Voyage fixture checks passed.');
