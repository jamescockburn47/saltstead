// Offline gallery of actual local captures. Re-run after the live browser checks.
import { readFileSync, writeFileSync } from 'node:fs';
const rows = [
  ['boarding', 'Before: isolated deck', 'boarding-before-aim.png', 'The previous boarding scene. Zoom only; no connected traversal or focus time.'],
  ['boarding', 'Matchup and orders', 'boarding-tactics-briefing.png', 'Crew numbers, experience and instructions before the fight.'],
  ['boarding', 'Two grappled ships', 'boarding-tactics-decks.png', 'Two walkable hulls joined by two gangways, with cover, cannon and rigging. Blue coats are allies; red coats are opponents.'],
  ['boarding', 'Slow-motion focus', 'boarding-tactics-focus.png', 'Limited five-second reserve. Combat runs at 30% speed while view controls remain responsive; releasing aim restores focus.'],
  ['boarding', 'Across the defended gangway', 'boarding-tactics-crossed.png', 'Captured after crossing with real movement and sword inputs, without teleporting the captain.'],
  ['boarding', 'Surrender and experience', 'boarding-tactics-outcome.png', 'A completed fight. Enemies can strike their colours; surviving crew gain experience. Wounds are less costly than permanent losses.'],
  ['boarding', 'Death and checkpoint recovery', 'boarding-death.png', 'Actual NPC fire can kill the captain. Recovery restores the inn checkpoint, including crew, cargo, gold and experience.'],
  ['sea', 'Landing fleet', 'session-landing.png', 'The original landing battle remains. The long-running formation drift was fixed earlier in the session.'],
  ['sea', 'Sea combat before boarding', 'session-sea-battle.png', 'Current sailing/broadside view, captured in a staged local encounter. This is the existing sea combat; the current overhaul centres on boarding.'],
  ['ports', 'Port Royal', 'port-quality-street.png', 'Plaster, masonry, window surrounds, shutters, balconies, smaller paving and shadows.'],
  ['ports', 'Nassau', 'port-quality-nassau.png', 'The Caribbean district, with its own tavern, exports, rumours and commissions.'],
  ['ports', 'Havana', 'port-quality-havana.png', 'Spanish-style shutters and balconies.'],
  ['ports', 'Bristol', 'port-quality-bristol.png', 'Timber framing and slate-coloured roofs.'],
  ['ports', 'Cape Town', 'port-quality-cape-town.png', 'Pale plaster and stepped Dutch gables. District layouts remain similar.'],
  ['ports', 'NPC close-up', 'port-quality-person.png', 'Rounded faces, fingers, layered coats, hats, articulated legs and arms. Still visibly stylised.'],
  ['ports', 'Market street', 'port-quality-market.png', 'Procedural surfaces, awning, counter, barrels and shopkeeper.'],
  ['ports', 'Harbour frontage', 'port-quality-waterfront.png', 'Raised quay and tender pier above the existing sea shader, with a moored ship.'],
  ['services', 'Trade and medical supplies', 'session-supplies.png', 'Trade exports between ports. Buy up to three dressings for boarding; each heals 40 health.'],
  ['services', 'Recruitment and morale', 'session-recruitment.png', 'Recruit within the hull berth limit and buy supper. New hands dilute the crew’s average combat experience.'],
  ['services', 'Shipwright and prize broker', 'session-shipyard.png', 'Repair damage, sell captured ships and buy the next hull. Availability depends on gold and current damage.'],
  ['services', 'Inn checkpoint', 'session-checkpoint.png', 'Explicit save point. Death costs gains since that checkpoint.'],
  ['services', 'Sea commissions', 'port-quality-commission.png', 'Dispatch and freight rewards require another port and an offshore passage. Freight must be loaded before signing and remains reserved aboard.'],
];
const escape = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const cards = rows.map(([group, title, file, copy]) => {
  const data = readFileSync(new URL(`../media/${file}`, import.meta.url)).toString('base64');
  return `<figure data-group="${group}"><button class="photo" aria-label="Enlarge ${escape(title)}"><img loading="lazy" src="data:image/png;base64,${data}" alt="${escape(title)}"></button><figcaption><h2>${title}</h2><p>${copy}</p></figcaption></figure>`;
}).join('\n');
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Saltstead — session gallery</title>
<style>*{box-sizing:border-box}body{margin:0;background:#102129;color:#e9e3cf;font:16px/1.55 Georgia,serif}header,main{max-width:1500px;margin:auto;padding:28px}h1{font-size:36px;margin:0 0 12px}header p{max-width:980px;color:#bdc5c3}nav{display:flex;gap:10px;flex-wrap:wrap;margin-top:24px}button{cursor:pointer;font:inherit;color:inherit}nav button{border:1px solid #84714e;background:#243d45;padding:8px 16px;border-radius:4px}nav button[aria-pressed=true]{background:#9d804e;color:#fff}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,550px),1fr));gap:24px;padding-top:0}figure{margin:0;background:#1b3138;border:1px solid #35515a;border-radius:8px;overflow:hidden}.photo{display:block;width:100%;border:0;padding:0;background:#102129}.photo img{display:block;width:100%;height:auto}figcaption{padding:15px 20px}h2{font-size:21px;margin:0 0 6px}figcaption p{margin:0;color:#c6cecb}dialog{padding:12px;background:#102129;border:1px solid #9d804e;max-width:96vw;max-height:96vh;color:#eee}dialog img{display:block;max-width:90vw;max-height:83vh}dialog button{float:right;background:#243d45;border:0;padding:8px 16px}dialog::backdrop{background:#000d}[hidden]{display:none!important}</style>
<header><h1>Saltstead · session gallery</h1><p>Actual screenshots from the local game, including staged test encounters. Click an image to enlarge. These are not concept renders. The connected boarding encounters are currently solo player-versus-NPC; online PvP and continuously simulated world-hull boarding are not implemented. The characters and districts remain stylised procedural models.</p><nav aria-label="Gallery categories">${['all','boarding','ports','services','sea'].map((x,i)=>`<button data-filter="${x}" aria-pressed="${i===0}">${x[0].toUpperCase()+x.slice(1)}</button>`).join('')}</nav></header><main>${cards}</main><dialog><button id="close">Close ×</button><img alt=""></dialog>
<script>const dialog=document.querySelector('dialog');document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-filter]').forEach(x=>x.setAttribute('aria-pressed',x===b));document.querySelectorAll('figure').forEach(f=>f.hidden=b.dataset.filter!=='all'&&b.dataset.filter!==f.dataset.group)});document.querySelectorAll('.photo').forEach(b=>b.onclick=()=>{const img=dialog.querySelector('img');img.src=b.querySelector('img').src;img.alt=b.querySelector('img').alt;dialog.showModal()});document.querySelector('#close').onclick=()=>dialog.close();</script></html>`;
writeFileSync(new URL('../media/session-improvements.html', import.meta.url), html);
console.log(`Gallery: ${rows.length} actual game captures → media/session-improvements.html`);
