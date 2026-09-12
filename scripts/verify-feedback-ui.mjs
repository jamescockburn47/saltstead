import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setupFeedback, feedbackOpen } from '../src/feedback-ui.js';

const elements = new Map(), listeners = new Map();
const element = id => {
  const el = { id, value: '', style: {}, inert: false, isConnected: true, events: {},
    addEventListener(type, callback) { this.events[type] = callback; },
    focus() { document.activeElement = this; } };
  elements.set(id, el); return el;
};
for (const id of ['feedback','fbmsg','fberr','fbok','fbsend','fbclose','btnfeedback','feedbackbtn','helpfeedback','fbemail','kind']) element(id);
const wrap = elements.get('feedback'), opener = elements.get('feedbackbtn');
const fields = ['kind','fbemail','fbmsg','fbsend','fbclose'].map(id => elements.get(id));
wrap.querySelectorAll = () => fields;
wrap.querySelector = () => ({ value: 'bug' });
globalThis.document = { body: { children: [opener, wrap] }, activeElement: opener, getElementById: id => elements.get(id) };
globalThis.window = { addEventListener(type, fn, options) {
  assert(options === true || options.capture, 'feedback listeners capture before game input');
  if (!listeners.has(type)) listeners.set(type, []); listeners.get(type).push(fn);
} };
const game = { keys: new Set(['KeyW']), dragging: true,
  adventure: { keys: new Set(['KeyF']), drag: true, aiming: true } };
setupFeedback({ getGame: () => game });
let leaked = 0;
function key(code, type = 'keydown', shiftKey = false) {
  const e = { code, key: code === 'Tab' ? code : code, shiftKey, stopped: false, prevented: false,
    stopImmediatePropagation() { this.stopped = true; }, preventDefault() { this.prevented = true; } };
  for (const fn of listeners.get(type)) { fn(e); if(e.stopped) break; }
  if(!e.stopped) leaked++;
  return e;
}
key('KeyF'); assert.equal(leaked,1,'counterexample: closed form allows gameplay');
opener.events.click(); assert(feedbackOpen()); assert(opener.inert); assert.equal(document.activeElement.id,'fbmsg');
assert.equal(game.keys.size,0); assert.equal(game.adventure.keys.size,0);
assert(!game.dragging && !game.adventure.drag && !game.adventure.aiming);
elements.get('fbsend').focus();
for (const code of ['KeyF','KeyQ','KeyM','KeyE','F2','Space','Digit1']) {
  key(code); key(code,'keyup');
}
assert.equal(leaked,1,'button focus still captures every gameplay key');
assert(!key('KeyW').prevented,'typing keeps native editing');
assert(key('F2').prevented,'function key cannot open atlas or browser commands');
fields.at(-1).focus(); key('Tab'); assert.equal(document.activeElement,fields[0]);
key('Tab','keydown',true); assert.equal(document.activeElement,fields.at(-1));
game.keys.add('KeyS'); key('Escape');
assert(!feedbackOpen()); assert(!opener.inert); assert.equal(document.activeElement,opener); assert.equal(game.keys.size,0);
key('KeyQ'); assert.equal(leaked,2,'game controls resume on close');
const main=readFileSync('src/main.js','utf8');
assert(main.indexOf('setupFeedback({')<main.indexOf('bootTitle(titleOptions)'));
assert(main.indexOf('if (feedbackOpen() ||')<main.indexOf('this.adventure.frame(dt)'));
assert(readFileSync('src/feedback-ui.js','utf8').split('\n').length<=300);
const pkg=JSON.parse(readFileSync('package.json')), lock=JSON.parse(readFileSync('package-lock.json'));
assert.equal(pkg.version,lock.version); assert.equal(pkg.version,lock.packages[''].version);
console.log('Feedback UI: capture priority, typing, button hotkeys, focus, held controls, pause wiring and release manifest consistency passed.');
