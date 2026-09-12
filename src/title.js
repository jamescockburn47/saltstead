// The title screen — Moorstead's login structure, ported. The screen has two
// states gated by setLoggedIn: the login box (claim an invite on the dash, or
// board as a guest) and the play box (continue / new voyage / sign out).
//
// The invite claim POSTs to /dash/auth/claim — the harbourmaster's ledger on
// the EVO (~/saltstead/dash) owns codes, accounts, rooms, tokens and warden
// standing; this client never validates codes. Codes are minted on the ledger
// UI (LAN-only, EVO :8097). If the EVO is unreachable the claim fails soft
// and the guest door stays open.

import { devicePid, loadAuth, saveAuth, displayName, isWarden } from './identity.js';
import { hasSave, clearSave } from './save.js';

export function bootTitle({ onStart, prepareStart = () => null }) {
  const $ = (id) => document.getElementById(id);
  const screen = $('titlescreen'), loginBox = $('loginbox'), playBox = $('playbox');
  const msg = $('loginmsg');
  let auth = loadAuth(localStorage);
  let starting = false;

  function setLoggedIn(a) {
    auth = a;
    loginBox.style.display = a ? 'none' : 'flex';
    playBox.style.display = a ? 'flex' : 'none';
    if (a) {
      $('welcome').textContent = `Welcome aboard, ${displayName(a)}`
        + (a.guest ? ' (guest)' : isWarden(a) ? ' \u2014 WARDEN OF THE SEAS' : '');
      $('btncontinue').disabled = true;
      hasSave().then((h) => { $('btncontinue').disabled = !h; });
    }
  }

  $('btnclaim').addEventListener('click', async () => {
    const code = $('invitecode').value.trim().toLowerCase();
    const name = $('invitename').value.trim();
    if (!code || !name) { msg.textContent = 'Code and name, sailor.'; return; }
    msg.textContent = 'Hailing the harbourmaster\u2026';
    try {
      const r = await fetch('/dash/auth/claim', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code, name, pid: devicePid(localStorage) }),
      });
      const d = await r.json();
      if (!r.ok || !d.ok) {
        msg.textContent = d.error || 'The harbourmaster refused that code.';
        return;
      }
      const a = {
        code, name: d.name || name, acct: d.acct,
        room: d.room || 'brine', token: d.token, warden: d.warden === true,
      };
      saveAuth(localStorage, a);
      msg.textContent = '';
      setLoggedIn(a);
    } catch {
      msg.textContent = 'The harbourmaster is not answering \u2014 '
        + 'board as a guest for now.';
    }
  });

  $('btnguest').addEventListener('click', () => {
    const a = { guest: true, name: $('invitename').value.trim() };
    saveAuth(localStorage, a);
    setLoggedIn(a);
  });

  $('btnlogout').addEventListener('click', () => {
    saveAuth(localStorage, null);
    setLoggedIn(null);
  });

  // a new voyage begins with a CHOICE OF COLOURS (faction.js): the black
  // flag or the King's. The choice is stored in the save, not the account —
  // every fresh voyage asks again.
  $('btnnew').addEventListener('click', () => {
    const sc = $('sidechoice');
    sc.style.display = sc.style.display === 'flex' ? 'none' : 'flex';
  });
  for (const [btn, side] of [['btnpirate', 'pirate'], ['btnnavy', 'navy']]) {
    $(btn).addEventListener('click', async () => {
      if (starting) return;
      starting = true;
      try {
        const departure = prepareStart(side);
        $('starterror').textContent = '';
        await clearSave();
        screen.style.display = 'none';
        await onStart(null, auth, side, departure);
      } catch (error) {
        screen.style.display = 'flex';
        $('starterror').textContent = `Could not start: ${error.message}`;
      } finally { starting = false; }
    });
  }

  $('btncontinue').addEventListener('click', () => {
    screen.style.display = 'none';
    onStart('continue', auth);
  });

  setLoggedIn(auth);
}
