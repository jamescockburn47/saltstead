import {readFileSync,writeFileSync} from 'node:fs';
import {LEGENDS} from '../src/legends.js';
import {STORY_BY_ID,STORY_EFFECTS} from '../src/story-catalogue.js';

const verdicts={
  'dragons-wales':'The dragon is visibly separate from its nest and uses articulated wing and tail motion. The membrane silhouette remains stylised.',
  'bermuda-triangle':'Three signal gates and wrecks identify the anomalous water. Geometry remains spare rather than a dense graveyard.',
  'kraken-deep':'The live grip surrounds the ship with curved tentacles. Crew axes and gun damage remain gameplay, not scenery.',
  corryvreckan:'The spiral is readable and its full circuit is in sea. Foam shows the current; the ocean surface is not a simulated funnel.',
  'flying-dutchman':'The ghost is now a brig with translucent green canvas and hull. Its complete orbit is clear of land.',
  'davy-jones':'The vault gate and offerings give the dead water a visible destination. The gate is a scenic marker, not an underwater interior.',
  'plate-fleet':'Broken hull ribs, masts and salvage markers make the dive site visible. Diving remains a shipboard action.',
  'el-dorado':'The river-mouth launch has a ruined quay and palms. The expedition goes inland through narrative; the city is not falsely placed at sea.',
  maelstrom:'The northern spiral has a rocky fringe and a clear sea circuit. Its current shares the same rule family as Corryvreckan.',
  charybdis:'The paired ruins identify the Mediterranean spiral. The full trial route is reachable water.',
  sirens:'Seated sea-women and a ruined lyre identify the becalmed water. Faces and poses remain simple procedural forms.',
  umibozu:'Wet brow ridges, shaded eye sockets, a faint mouth and low mist give the watcher a face. It remains an abstract shadow monk.',
  roc:'Layered tapered flight feathers, a raptor brow, hooked bill and curled talons replace the flat oval wings. It remains stylised procedural art.',
  leviathan:'A horned sea-beast head distinguishes Leviathan from the Kraken. Its grasp still uses the shared tentacle fight.',
  'white-whale':'A scarred white animal and blow mark the committed attack line. The visible world position now belongs to the collision state.',
  'mary-celeste':'Pale wreck ribs and rigging mark the Ghost Fleet. This is still a sparse salvage ground.',
  'fountain-of-youth':'Spring spray, basin rings and broken columns identify the healing water. No walkable sanctuary is implied.',
  'selkie-skerries':'Visible seals on skerries mark the covenant waters. These small figures are less detailed than the port characters.',
  'cape-horn':'Rock stacks, spray, wreckage and a signal lamp give the storm a local landmark. The actual geography remains the terrain system.',
  ryugu:'The jade-roofed palace rests on a weathered masonry platform, reef and submerged stairway. It is a dive landmark, not a walkable temple or underwater exploration mode.',
};
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const cards=LEGENDS.filter(l=>l.kind!=='haven').map(l=>{
  const q=STORY_BY_ID[l.id],effect=STORY_EFFECTS[q.effect];
  const reward=`${q.xp} XP · ${q.relic} · ${(effect.amount*100).toFixed(1).replace('.0','')}% ${effect.name}`;
  const png=readFileSync(`media/legend-${l.id}.png`).toString('base64');
  return `<article data-chapter="${q.chapter}"><button class="picture" aria-label="Enlarge ${escape(l.name)}"><img loading="lazy" src="data:image/png;base64,${png}" alt="Actual Saltstead rendering of ${escape(l.name)}"></button><div class="copy"><small>${q.chapter} · ${l.kind}</small><h2>${escape(l.name)}</h2><p>${escape(q.objective)}</p><p class="reward">${escape(reward)}${q.gold?` · ${q.gold} additional gold`:''}</p><p class="verdict">${escape(verdicts[l.id])}</p></div></article>`;
}).join('\n');
const bonus=[
  ['grapples-countdown','Hold alongside','A real grapple countdown: five continuous seconds on a matched course. Opening the gap breaks the attempt.'],
  ['grapples-enemy-warning','Enemy boarding warning','NPCs also need the five-second window. Turn away or accelerate before the crew crosses.'],
  ['grapples-boarding','Grapples fast','The completed approach opens the existing two-deck fight, with crew numbers, experience, weapons and checkpoint stakes.'],
  ['legend-story-journal','The captain’s journal · F2','Regional proofs, captain XP, relic effects, shipyard requirements and a course to each objective.'],
].map(([file,title,caption])=>`<figure><button class="picture" aria-label="Enlarge ${escape(title)}"><img loading="lazy" src="data:image/png;base64,${readFileSync(`media/${file}.png`).toString('base64')}" alt="${escape(title)} in the actual game"></button><figcaption class="copy"><h2>${escape(title)}</h2><p>${escape(caption)}</p></figcaption></figure>`).join('');
const html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Saltstead — twenty legends</title><style>
*{box-sizing:border-box}body{margin:0;background:#101f28;color:#ece9dc;font:17px/1.55 system-ui}header{max-width:1100px;margin:60px auto 28px;padding:0 28px}h1{font:48px Georgia;margin:8px 0 20px;color:#e7c989}header p{max-width:900px;color:#c3ccd0}nav{display:flex;gap:10px;flex-wrap:wrap;margin:22px 0}button{cursor:pointer}nav button{background:#203640;border:1px solid #6c817c;border-radius:20px;padding:8px 17px;color:inherit}nav button[aria-pressed=true]{background:#d5bb79;color:#142630}main{max-width:1500px;padding:0 25px 60px;margin:auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(450px,1fr));gap:25px}article{background:#1b3039;border:1px solid #354950;border-radius:9px;overflow:hidden}article[hidden]{display:none}.picture{display:block;width:100%;border:0;background:#08151b;padding:0}.picture img{width:100%;display:block;aspect-ratio:1.6;object-fit:contain}.copy{padding:24px}small{color:#aabbc0;text-transform:uppercase;letter-spacing:.12em}h2{font:28px Georgia;color:#efdab2;margin:8px 0 15px}.reward{color:#d8be7e;font-size:15px}.verdict{border-top:1px solid #40535b;padding-top:14px;color:#b9c9cd;font-size:15px}dialog{padding:6px;background:#0a1820;border:1px solid #617576;max-width:96vw;color:white}dialog::backdrop{background:#000d}dialog img{max-width:94vw;max-height:85vh;display:block}dialog button{float:right;background:#304952;color:white;border:0;padding:8px 16px}@media(max-width:600px){main{display:block;padding:12px}article{margin-bottom:20px}h1{font-size:34px}header{margin-top:30px}}.bonus{max-width:1500px;margin:0 auto 70px;padding:0 25px}.bonus-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(450px,1fr));gap:25px}.bonus figure{margin:0;background:#1b3039;border:1px solid #354950;border-radius:9px;overflow:hidden}@media(max-width:600px){.bonus-grid{display:block}.bonus figure{margin-bottom:20px}} </style>
<header><small>Saltstead · actual local game captures</small><h1>The Broken Atlas</h1><p>All twenty non-haven legend sites, with their objectives, relics and permanent ship benefits. Complete two proofs in each regional branch to advance the story. Visiting a map marker alone earns nothing.</p><p>These are staged arrivals and photographer views of the real browser renderer. Monster captures wait for actual encounter phases. Pictures do not establish quest completion. The art remains stylised; visible ruins and rocks are scenic setpieces, not additional walkable land. Existing encounter loot is separate from the additional gold listed below.</p><nav aria-label="Region filter">${['all','atlantic','north','south','east'].map((s,i)=>`<button data-filter="${s}" aria-pressed="${i===0}">${s==='all'?'All 20':s[0].toUpperCase()+s.slice(1)}</button>`).join('')}</nav></header><main>${cards}</main><section class="bonus"><h2>Boarding and the captain�s journal</h2><p>Four additional captures from the actual gameplay verification.</p><div class="bonus-grid">${bonus}</div></section><dialog><button>Close</button><img alt="Enlarged actual game capture"></dialog><script>
const dialog=document.querySelector('dialog');document.querySelectorAll('.picture').forEach(b=>b.onclick=()=>{dialog.querySelector('img').src=b.querySelector('img').src;dialog.querySelector('img').alt=b.querySelector('img').alt;dialog.showModal()});dialog.querySelector('button').onclick=()=>dialog.close();document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-filter]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));document.querySelectorAll('article').forEach(a=>a.hidden=b.dataset.filter!=='all'&&a.dataset.chapter!==b.dataset.filter)});
</script></html>`;
writeFileSync('media/legend-improvements.html',html); console.log(`Twenty legends + four gameplay captures: ${(html.length/1048576).toFixed(1)} MiB`);
