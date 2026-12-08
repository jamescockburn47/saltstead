import { careerStatus } from './career.js';
import { portsFor, portAccess, servicePlace } from './port-policy.js';
import { nextHull } from './shipyard.js';
import { PRIZE_CREW } from './fleet.js';
import { relicSummaryLines } from './myth-relics.js';
const n=value=>Number(value||0).toFixed(1);
const minutes=s=>Number.isFinite(s)?`${Math.floor(s/60)} min`:'—';
const action=(label,run,disabled=false)=>({label,run,disabled});
const services={repair:'Ship repairs',provisions:'Provisions',crew:'Recruitment',shipwright:'Shipyard','buy-cargo':'Buy cargo','sell-cargo':'Sell cargo','settle-fish':'Fish market','settle-survey':'Survey office',shore:'Shore leave','sell-prize':'Prize sales',fence:'Prize broker','prize-court':'Prize court','public-market':'Public market','career-board':'Command board'};
const orders={balanced:'Routine watch',repair:'Repair parties',recover:'Convalescence',action:'Prepare for action',fishing:'Fishing party'};

export function captainPage(g,tab){
  const c=g.captaincy,r=c.report(),v=g.v2,home=servicePlace(g.career.home);
  if(tab==='voyage'){
    const f=v.forecast();
    return {title:'The next passage',eyebrow:g.course?'THE HELMSMAN HAS THE SHIP':'CHART TABLE',
      copy:'Make the decisions that keep her sailing. A larger company eats and drinks more; a battered ship spends longer at sea.',sections:[
        {title:g.course?'Under the helmsman’s care':'Lay a course',text:g.course?'Your hand keeps the charted course while you work aboard. He will hand back if the route becomes unsafe.':'Open the world chart, choose safe water and lay a course. One hand aboard can sail it while you visit the ship.',
          actions:[action('Open the world chart · M',()=>{g.commandDesk.hide();g.maps.toggleWorld();})]},
        {title:'Passage estimate',rows:[['Destination',g.course?.label||'No course laid'],['Estimated time',minutes(f.etaSeconds)],['Supply outlook',f.status==='no-route'?'Lay a checked route first':f.status==='safe'?'Stores and reserve aboard':f.status==='tight'?'Little reserve on arrival':'Restock or break the passage'],['Food endurance',minutes(r.endurance.foodSeconds)],['Water endurance',minutes(r.endurance.waterSeconds)]],text:'Estimates include present hull and crew condition, wind and the charted sea route. Encounters, weather changes and time at the fishing grounds can extend a passage.'},
        ...(v.quarryPilot?.id?[{title:'Tracked quarry under the lookout',text:'The lookout updates a safe intercept while the quarry remains in sight. Lost sight or unsafe water stops the pursuit. Press C to cancel the chase or T to take the helm; firing and grappling remain the captain’s decisions.'}]:[]),
        {title:'Around your ship',text:g.hullDef.below?'Go below through the hatch: the cabin holds your charts and research, with stores, mess and carpenter’s bench forward. Walk to a station and press E.':'Your voyage chest keeps the papers on deck. Larger hulls add a walkable cabin and working spaces below.',actions:[action(g.hullDef.below?'Visit the cabin':'Return to the deck',()=>{g.commandDesk.hide();if(g.hullDef.below&&g.mode!=='below')g.goBelow();})]},
        {title:'Mythic Relics & Trophies',text:g.relics?.length?relicSummaryLines(g.relics).join(' · '):'No mythic relics mounted yet. Conquer or survive legends across the oceans to earn visible ship trophies and lasting perks.'},
      ]};
  }
  if(tab==='stores'){
    const atPort=v.service('provisions',false),f=v.forecast();
    return {title:'The victualling book',copy:'Food, fresh water and repair timber share the voyage with you. Fishing helps the table; fresh water still needs a donor or a harbour.',sections:[
      {title:'Aboard',rows:[['Food portions',`${n(r.stores.food)} / ${n(r.capacity.food)}`],['Water measures',`${n(r.stores.water)} / ${n(r.capacity.water)}`],['Repair stores',`${n(r.stores.repair)} / ${n(r.capacity.repair)}`],['People to feed',`${c.mouths()}`],['Chest',`${Math.floor(g.gold)} doubloons`]]},
      {title:atPort?`Restock at ${g.port.haven.name}`:'Plan a replenishment',text:atPort?'The chandler loads only what you buy. Repairs to the ship are a separate yard service.':'Enter an admitted harbour to buy stores, or hail an observable friendly ship. Transfers take time alongside.',actions:atPort?['next-leg','return','full'].map(target=>{
        const quote=c.quoteRestock(target,{seconds:f.etaSeconds||600});
        return action(`${target==='full'?'Fill the lockers':target==='return'?'Outward and return reserve':'Next leg and reserve'} · ${Math.ceil(quote.total)} doubloons`,()=>v.restock(target),!quote.canBuy);
      }):[action('Find a harbour',()=>g.commandDesk.show('ports')),action('Open the signal book · G',()=>{g.commandDesk.hide();g.signalSquadron();})]},
      ...(r.catches.unassigned?[{title:`Allocate ${r.catches.unassigned} catches`,text:'Each catch stays whole. Preserve every catch that fits, leaving oversized catches pending, or send the whole queue to the sale well.',rows:[['Food-locker space',`${n(r.catches.plan.foodSpace)} portions`],['Whole catches that fit',`${r.catches.plan.preservableCount} of ${r.catches.plan.count} · ${n(r.catches.plan.preservablePortions)} portions`],['Whole queue sale value',`${r.catches.plan.saleValue} doubloons`]],actions:[action(r.catches.plan.preservableCount?'Preserve every whole catch that fits':'Preserve · no whole catch fits',()=>c.allocateCatches('food'),!r.catches.plan.preservableCount),action('Keep the whole queue for sale',()=>c.allocateCatches('sale'))]}]:[]),
      {title:'Put out the lines',text:'Slow below fishing speed to use a line yourself. A fishing party uses spare hands and needs unhurried water.',actions:[action('Assign a fishing party',()=>c.setOrder('fishing'),!r.orderOptions.find(x=>x.order==='fishing')?.available),action('Take a line · P',()=>{g.commandDesk.hide();if(g.mode==='below')g.goUp();g.toggleLines();})]},
      ...(r.distress.status==='awaiting-assistance'?[{title:'Ship in distress',text:'The crew will not deteriorate further. Accept passage to an admitted port; the rescuer takes a quarter of the chest. A penniless crew can still accept passage.',actions:[action('Accept distress passage',()=>v.rescue())]}]:[]),
    ]};
  }
  if(tab==='crew'||tab==='work')return {title:tab==='crew'?'People before canvas':'Keep her seaworthy',copy:'Orders divide the available hands. Men repairing, resting or fishing cannot also form a full fighting party.',sections:[
    {title:'The muster',rows:[['Hands aboard',`${g.crew} / ${g.hullDef.berths}`],['Fit',n(r.crew.fit)],['Tired',n(r.crew.tired)],['Wounded',n(r.crew.wounded)],['Working strength',n(r.crew.effectiveCrew)],['Sailing pace',`${Math.round(r.speedFactor*100)}%`],['Handling',`${Math.round(r.handlingFactor*100)}%`]]},
    {title:'Standing order',text:'Allocation and expected effect update against the live muster, damage and stores.',actions:r.orderOptions.map(option=>action(`${orders[option.order]} · ${c.state.order===option.order?'CURRENT':option.available?option.effect:option.reason}`,()=>c.setOrder(option.order),c.state.order===option.order||!option.available))},
    {title:'The watch at work',rows:Object.entries(r.allocations).filter(([,value])=>value>0).map(([key,value])=>[key[0].toUpperCase()+key.slice(1),String(value)])},
    {title:'Carpenter’s report',rows:[['Hull',`${Math.round(g.hull.hull*100)}%`],['Rig',`${Math.round(g.hull.rig*100)}%`],['Material aboard',`${n(r.stores.repair)} repair stores`]],text:'Repair parties work slowly during the passage and consume real timber and canvas. When the work or materials end, the hands return once to routine watch. A port yard restores the ship at once for its quoted fee.',actions:[action('Set repair parties to work',()=>c.setOrder('repair'),!r.orderOptions.find(x=>x.order==='repair')?.available),action('Drill the guns · K',()=>{g.commandDesk.hide();if(g.mode==='below')g.goUp();c.setOrder('action');g.startDrill();},!r.orderOptions.find(x=>x.order==='action')?.available)]},
  ]};
  if(tab==='research'){
    const notes=c.state.research.evidence;
    return {title:'A working chart room',copy:'Collect observations at sea, then connect the notes. A finding opens a useful route or approach; the legends still demand their own proof.',sections:[
      {title:'Take observations',text:'Heave the chip log, sail a measured run, then fix the reckoning by a permitted celestial sight or landfall. Wreck logs, unusual weather and local catches can answer other questions.',actions:[action('Ask for a chip-log cast',()=>{v.research.cast();return 'The log line measures this run.';}),action('Take a celestial sight',()=>{g.commandDesk.hide();if(g.mode==='below')g.goUp();g.toggleStars();})]},
      ...c.research.list().map(chain=>({title:chain.question,text:chain.resolved?chain.finding?.instruction||'Finding entered in your papers.':chain.requirements.join(' + '),rows:chain.candidates.filter(e=>chain.selected.includes(e.id)).map(e=>['Selected note',e.label]),actions:chain.resolved?[action('Present this finding with current orders',()=>v.research.submit(chain.id))]:[...chain.candidates.map(e=>action(`${chain.selected.includes(e.id)?'✓ ':''}${e.label}`,()=>c.research.select(chain.id,chain.selected.includes(e.id)?chain.selected.filter(id=>id!==e.id):[...chain.selected,e.id]))),action('Compare the selected notes',()=>v.research.resolve(chain.id),chain.selected.length===0)]})),
      {title:`Journal · ${notes.length} observations`,rows:c.research.list().flatMap(chain=>chain.candidates).filter((e,i,all)=>all.findIndex(x=>x.id===e.id)===i).map(e=>['Filed note',e.label])},
    ]};
  }
  if(tab==='career'){
    const status=careerStatus(g.career),next=nextHull(g.hullId),op=g.career.operation;
    return {title:g.faction==='navy'?'The King’s commission':'Articles of the compact',eyebrow:home?.name?.toUpperCase(),copy:g.faction==='navy'?'Protect merchant passage, your squadron and those in danger at sea. Institutional support comes with accountable conduct.':'Enrich the company, keep your chosen haven supplied and break the forces that would close it. Rival raiders are rivals, even under a black flag.',sections:[
      {title:'Your command',rows:[['Designated home',home?.name||g.career.home],['Operations completed',`${status.completed.length} / 5`],...(g.faction==='navy'?[['Commission',status.commission],['Standing',String(status.standing)]]:[]),['Next hull',next?`${next.name} · ${g.hullAccess(next.id).allowed?'earned access':g.hullAccess(next.id).reason}`:'Master of the ladder']]},
      ...(status.active?[{title:`${status.active.stage} · ${status.active.name}`,text:status.active.briefing,rows:status.active.requirements.map(r=>[r.complete?'Complete':'To do',r.text]),actions:g.careerOps.actions().map(a=>action(a.label,()=>v.operationAction(a.id),!a.enabled))}]:[{title:'A command to remember',text:'Your regional campaign is complete. Keep trading and sailing, explore the Broken Atlas, or retire this command at home.'}]),
      ...(op?.status==='active'?[{title:'Orders afloat',rows:[['Distance sailed',`${Math.floor(op.metrics.sailed)} m`],['Enemy contact',op.metrics.hostileContact?'Observed':'Still to encounter'],['Mission cargo secured',`${op.metrics.cargo}`]],actions:op.spawns.filter(s=>!op.resolved.includes(s.id)).map(s=>action(`Chart · ${s.role.replaceAll('-',' ')} (${s.profile})`,()=>{const m=g.merchants.live.get(s.id)?.m||s;g.commandDesk.hide();v.chartShip(m);} ))}]:[]),
      {title:'Beyond the career',text:'The Broken Atlas remains a separate expedition across the world’s legends. Either career or genuine Atlas proofs can earn larger hulls; neither awards the other’s achievements.',actions:[action('Open the Broken Atlas · F2',()=>{g.commandDesk.hide();g.storyRuntime.ui?.show?.();g.storyRuntime.journal?.show?.();})]},
    ]};
  }
  return {title:'Harbours of the two flags',copy:'Admission follows your colours. Neutral quays keep a local truce, but their approaches attract both sides. Inspect the water before leaving.',sections:portsFor(g.faction,g.career).map(p=>{
    const access=portAccess(p.id,g.faction,g.career);return {title:`${p.name}${access.home?' · your home':''}`,text:access.reason,rows:[['Services',access.services.filter(s=>services[s]).map(s=>services[s]).join(', ')]],actions:[action('Find on the world chart',()=>{g.commandDesk.hide();g.maps.toggleWorld();g.maps.focusPort?.(p.id);})]};
  })};
}
