import { gatherContext, submitFeedback } from './feedback.js';
import { displayName, loadTabAuth } from './identity.js';

let opened = false;
export const feedbackOpen = () => opened;

// Installed before Game constructs its capture listeners, including boarding
// and the atlas. The dialog owns keys even when a button has focus.
export function setupFeedback({ getGame = () => window.saltstead, closeHelp = () => {} } = {}) {
  const wrap = document.getElementById('feedback');
  const message = document.getElementById('fbmsg'), error = document.getElementById('fberr');
  const success = document.getElementById('fbok'), send = document.getElementById('fbsend');
  let previousFocus = null, busy = false;
  const background = new Map();
  function clearControls() {
    const game = getGame();
    game?.keys?.clear();
    if (game) game.dragging = false;
    if (game?.adventure) {
      game.adventure.keys.clear(); game.adventure.drag = false; game.adventure.aiming = false;
    }
  }
  function show(value) {
    if (value === opened) return;
    clearControls(); opened = value;
    wrap.style.display = value ? 'flex' : 'none';
    if (value) {
      previousFocus = document.activeElement;
      for (const child of document.body.children) if (child !== wrap) {
        background.set(child, child.inert); child.inert = true;
      }
      if (!busy) { error.textContent = ''; success.style.display = 'none'; }
      message.focus();
    } else {
      for (const [child, inert] of background) child.inert = inert;
      background.clear();
      if (previousFocus?.isConnected) previousFocus.focus();
    }
  }
  for (const type of ['keydown', 'keyup', 'keypress']) window.addEventListener(type, e => {
    if (!opened) return;
    e.stopImmediatePropagation();
    if (e.code === 'Escape') { e.preventDefault(); if (type === 'keydown') show(false); return; }
    if (/^F\d+$/.test(e.code)) e.preventDefault();
    if (type === 'keydown' && e.key === 'Tab') {
      const fields = [...wrap.querySelectorAll('input:not(:disabled),textarea,button:not(:disabled)')];
      const first = fields[0], last = fields.at(-1);
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }, true);
  // Allow the form to scroll, without zooming the ship's camera underneath.
  window.addEventListener('wheel', e => { if (opened) e.stopImmediatePropagation(); }, { capture: true, passive: true });
  for (const id of ['btnfeedback', 'feedbackbtn', 'helpfeedback'])
    document.getElementById(id).addEventListener('click', () => { closeHelp(); show(true); });
  document.getElementById('fbclose').addEventListener('click', () => show(false));
  send.addEventListener('click', async () => {
    if (busy) return;
    const text = message.value.trim();
    if (text.length < 8) { error.textContent = 'A bit more detail — at least a sentence.'; return; }
    busy = true; send.disabled = true; error.textContent = 'Sending…'; success.style.display = 'none';
    const game = getGame();
    try {
      const result = await submitFeedback({
        kind: wrap.querySelector('input[name="fbkind"]:checked')?.value || 'feedback',
        message: text, email: document.getElementById('fbemail').value.trim().toLowerCase(),
        name: game?.captainName || displayName(loadTabAuth(localStorage,sessionStorage)),
        context: gatherContext(game, game?.adventure?.active ? (game.adventure.battle ? 'boarding' : 'port-town') : game ? 'at-sea' : 'title'),
      });
      if (!result.ok) { error.textContent = result.err || 'That did not work — try again.'; return; }
      error.textContent = ''; message.value = '';
      success.textContent = result.msg || 'Noted on the ledger — thank you.'; success.style.display = 'block';
    } catch {
      error.textContent = 'The harbourmaster is not answering — your message is kept here. Try again later.';
    } finally { busy = false; send.disabled = false; }
  });
}
