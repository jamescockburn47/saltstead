// Player-code login is server validated; names are only sent when registering
// an unused code. Returning codes never rename an existing account.
import { devicePid, loadTabAuth, saveTabAuth, displayName, isWarden } from './identity.js';
import { configureSaveSlot, loadGame, clearSave } from './save.js';
import { cleanName } from './captain-profile.js';

export function bootTitle({ onStart, prepareStart = () => null }) {
  const $ = id => document.getElementById(id);
  const screen = $('titlescreen'), msg = $('loginmsg');
  let auth = loadTabAuth(localStorage,sessionStorage), busy = true, registrationCode = null, canContinue = false;
  function lock(value) {
    busy = value;
    for (const id of ['btnclaim','btnguest','btnlogout','btnnew','btnpirate','btnnavy','invitecode','invitename','inviteship']) $(id).disabled = value;
    $('btncontinue').disabled = value || !auth || !canContinue;
  }
  function render(saved) {
    $('loginbox').style.display = auth ? 'none' : 'flex';
    $('playbox').style.display = auth ? 'flex' : 'none';
    $('firstprofile').hidden = true; registrationCode = null;
    $('sidechoice').style.display = 'none';
    $('welcome').textContent = auth ? `Welcome aboard, ${displayName(auth)}`
      + (auth.guest ? ' (guest)' : isWarden(auth) ? ' — WARDEN OF THE SEAS' : '') : '';
    $('voyagesummary').textContent = saved
      ? `Continue aboard ${saved.shipName || auth?.shipName || 'The Sea Rover'}. Saved on this browser for this player.`
      : 'No voyage saved for this player on this browser.';
    canContinue = !!saved; lock(false);
  }
  async function activate(next) {
    const previous = auth;
    try {
      await configureSaveSlot(next);
      const saved = await loadGame();
      auth = next && { ...next,
        name: cleanName(next.name,24) || cleanName(saved?.captainName,24) || '',
        shipName: cleanName(saved?.shipName) || cleanName(next.shipName),
      };
      saveTabAuth(localStorage,sessionStorage,auth); render(saved);
    } catch (error) {
      await configureSaveSlot(previous); throw error;
    }
  }
  $('invitecode').addEventListener('input', () => {
    registrationCode = null; $('firstprofile').hidden = true;
    $('invitename').value = ''; $('inviteship').value = '';
    $('btnclaim').textContent = 'Sign in with player code';
  });
  $('btnclaim').addEventListener('click', async () => {
    if (busy) return;
    const code = $('invitecode').value.trim().toLowerCase();
    if (!code) { msg.textContent = 'Enter your player code.'; return; }
    const registering = registrationCode === code;
    const name = registering ? cleanName($('invitename').value,24) : '';
    const shipName = registering ? cleanName($('inviteship').value) : null;
    if (registering && (!name || !shipName)) { msg.textContent = 'Choose a captain name and a ship name.'; return; }
    lock(true); msg.textContent = 'Hailing the harbourmaster…';
    try {
      const r = await fetch('/dash/auth/claim', {
        method: 'POST', headers: {'content-type':'application/json'},
        body: JSON.stringify({code,name,pid:devicePid(localStorage)}),
        signal: AbortSignal.timeout(15000),
      });
      const d = await r.json();
      if (!r.ok || !d.ok) {
        if (d.error === 'And your name, captain?') {
          registrationCode = code; $('firstprofile').hidden = false;
          $('btnclaim').textContent = 'Create captain and sign in';
          msg.textContent = 'First time aboard: name your captain and ship.';
          lock(false); $('invitename').focus();
        } else msg.textContent = d.error || 'The harbourmaster refused that code.';
        return;
      }
      if (typeof d.acct !== 'string' || typeof d.token !== 'string' || !d.token)
        throw new Error('Incomplete account response');
      await activate({code,name:d.name,shipName,acct:d.acct,room:d.room||'brine',token:d.token,warden:d.warden===true});
      msg.textContent = '';
    } catch {
      msg.textContent = 'Could not sign in or open local saves. Please try again; existing voyages are kept.';
    } finally { lock(false); if (!auth) $('btncontinue').disabled = true; }
  });
  $('btnguest').addEventListener('click', async () => {
    if (busy) return; lock(true);
    try { await activate({guest:true,name:''}); msg.textContent = ''; }
    catch { msg.textContent = 'Could not open guest saves. Please try again.'; }
    finally { lock(false); }
  });
  $('btnlogout').addEventListener('click', async () => {
    if (busy) return; lock(true);
    try {
      await activate(null); $('invitecode').value=''; $('invitename').value=''; $('inviteship').value='';
      $('btnclaim').textContent='Sign in with player code';
    } catch { msg.textContent='Could not sign out. Please try again.'; }
    finally { lock(false); }
  });
  $('btnnew').addEventListener('click', () => {
    if (busy) return;
    const sc=$('sidechoice'); sc.style.display=sc.style.display==='flex'?'none':'flex';
    $('voyagecaptain').value=auth?.name||'';
    $('voyagecaptain').readOnly=!!auth?.name;
    $('voyageship').value=auth?.shipName||'';
  });
  for (const [button,side] of [['btnpirate','pirate'],['btnnavy','navy']]) $(button).addEventListener('click', async () => {
    if (busy || !auth) return; lock(true);
    try {
      const departure=prepareStart(side); $('starterror').textContent='';
      auth={...auth,name:cleanName($('voyagecaptain').value,24)||auth.name||'Sea Rover',
        shipName:cleanName($('voyageship').value)||auth.shipName||'The Sea Rover'};
      saveTabAuth(localStorage,sessionStorage,auth);
      await clearSave(); canContinue=false; screen.style.display='none';
      await onStart(null,auth,side,departure);
    } catch (error) { screen.style.display='flex'; $('starterror').textContent=`Could not start: ${error.message}`; }
    finally { lock(false); }
  });
  $('btncontinue').addEventListener('click', async () => {
    if (busy || !auth) return; lock(true);
    try { screen.style.display='none'; await onStart('continue',auth); }
    catch (error) { screen.style.display='flex'; $('starterror').textContent=`Could not continue: ${error.message}`; }
    finally { lock(false); }
  });
  lock(true);
  return configureSaveSlot(auth,{migrateLegacy:true}).then(async () => {
    await activate(auth);
  }).catch(error => {
    msg.textContent=`Local saves could not be opened: ${error.message}. Reload to try again.`;
    // Keep the play buttons locked: a storage failure must not start a voyage
    // that would silently lose progress or overwrite an unread save.
    lock(true); throw error;
  });
}
