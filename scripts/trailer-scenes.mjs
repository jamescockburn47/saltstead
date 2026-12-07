// Browser-side shot staging. Real game simulation, attacks, collision and transactions.
import { hullById } from '../src/shipyard.js';
import { latLonToWorld } from '../src/earth.js';
import { DAY_LENGTH, solarState } from '../src/skymath.js';
import { windAt } from '../src/wind.js';
import { seaBandsFor, windProfile } from '../src/weather.js';
import { setSeaBands, setWaveAxes, waveAxisFor } from '../src/waves.js';
import { portDestination } from '../src/port-voyage.js';
import { boardingWaypoint } from '../src/boarding-ground.js';

export const shots = [
  ['01-ocean',8,'SALTSTEAD','The sea never signed the treaty.'],
  ['02-water',6,'A SEA WITH TEETH','Follow the wind. Read the water.'],
  ['03-broadside',10,'BRING YOUR GUNS TO BEAR','Real broadsides. Real consequences.'],
  ['04-cannons',6,'FIRE. RELOAD. MANOEUVRE.','One good broadside can turn a fight.'],
  ['05-grapples',6,'FIVE SECONDS ALONGSIDE','Hold position to board. Break away to escape.'],
  ['06-musket',8,'STEADY YOUR AIM','Slow-motion focus. Unreliable black powder.'],
  ['07-pistol',6,'MAKE THE SHOT COUNT','Pistol ready. The enemy is closing.'],
  ['08-sword',8,'TAKE THEIR DECK','Steel, cover and a crew worth trusting.'],
  ['09-hong-kong',7,'STEP ASHORE IN HONG KONG','Walk the quays. Find your next opportunity.'],
  ['10-japan',6,'NEW PORTS. NEW HORIZONS.','From Caribbean havens to the ports of Japan.'],
  ['11-trade',7,'BUILD YOUR FORTUNE','Trade cargo. Recruit hands. Prepare for sea.'],
  ['12-upgrade',5,'YOUR FIRST SHIP UPGRADE','Visit the shipwright. Commission a Cutter.'],
  ['13-finale',7,'YOUR NEXT VOYAGE STARTS HERE','www.saltstead.app'],
];
let g, skyT, sea, foe, angle, kind, fired, pilot;
export function init() {
  g = window.saltstead; g.renderer.setAnimationLoop(null);
  g.applyQuality('fine'); g.gfxWatch.manual = true; g.watchFrame = () => {};
  g.persist = async () => {}; g.saveClock = 1e9; g.encounterClock = 1e9;
  g.starter.stage = 'done'; g.warden = true; g.weatherLock = true;
  g.captainName = 'Captain Vale'; g.shipName = 'The Resolute';
  g.merchants.spawnable = () => [];
  pilot = g.merchants.update.bind(g.merchants);
  window.filmEvents = [];
}
function event(type,t) { window.filmEvents.push({shot:kind,type,t}); }
function clearSea() {
  if(g.adventure.active) g.adventure.leave();
  for(const e of g.merchants.live.values()) g.scene.remove(e.group);
  g.merchants.live.clear(); g.merchants.looted.clear(); g.merchants.update=pilot;
  g.portui.hide(); g.keys.clear(); g.photoCam=null; g.course=null;g.route=null;
  g.boardAttempt=null;g.enemyGrapple=null;g.helmStopped=false;
  g.hull.hull=1;g.hull.rig=1;g.crippled=false;g.boardable=null;
}
function water(lat,lon,hull='frigate',frac=.705) {
  clearSea();g.setHull(hullById(hull));g.crew=Math.min(12,g.hullDef.berths);g.crewExperience=.55;
  Object.assign(g.ship,latLonToWorld(lat,lon),{speed:5,yaw:2.1,trim:.65,rudder:0});
  g.mode='helm';g.anchorDown=false;g.geoClock=0;g.weatherState='clear';g.gloom=0;
  skyT=DAY_LENGTH*(6+frac);g.dayStart=skyT-g.t;
  g.last=performance.now()-33.333;g.frame();
  const w=windAt(g.ship.x,g.ship.z);
  sea=seaBandsFor(windProfile(g.coastDist,w.speed),g.coastDist);
  Object.assign(g.seaBands,sea);setSeaBands(sea.swell,sea.chop);
  setWaveAxes(waveAxisFor(w.from),waveAxisFor(w.from));g.seaAxisSet=true;
  angle=Math.atan2(solarState(skyT).dir[0],solarState(skyT).dir[2]);
}
function orbit(u,dist,height,bearing,lookY=3,offsetX=0,offsetZ=0) {
  const az=bearing+u*.3,x=g.ship.x+offsetX,z=g.ship.z+offsetZ;
  g.photoCam={x:x+Math.sin(az)*dist,y:height,z:z+Math.cos(az)*dist,lookAt:{x,y:lookY,z}};
}
function board(weapon) {
  clearSea();g.setHull(hullById('brig'));g.crew=4;g.crewExperience=.55;g.lootSeed=1;
  const id=g.merchants.spawnEscort(g.ship.x+8,g.ship.z,0,'raider');
  const prize={id,m:g.merchants.live.get(id).m,dist:8};
  g.adventure.board(prize,5);g.adventure.weapon(weapon);
}
export async function stage(id) {
  kind=id;fired=-1;sea=null;
  document.body.dataset.shot=id;
  document.getElementById('briefingclose')?.click();
  if(id==='01-ocean'||id==='13-finale') water(-54,90,id==='13-finale'?'galleon':'frigate');
  if(id==='02-water') {water(-54,90,'sloop',.72);g.shipGroup.visible=false;g.captain.group.visible=false;}
  if(id==='03-broadside'||id==='04-cannons') {
    water(20,-40,'brig',.38);g.ship.yaw=0;g.ship.speed=0;g.anchorDown=true;
    g.crew=8;g.gunCool=0;
    g.ship.yaw=g.wind.from;
    foe=g.merchants.spawnEscort(g.ship.x+Math.cos(g.ship.yaw)*35,g.ship.z-Math.sin(g.ship.yaw)*35,g.ship.yaw,'navy');
    const e=g.merchants.live.get(foe);e.m.speed=0;
    // A hove-to opponent; gunnery and its reload/damage remain real.
    g.merchants.update=()=>{};e.group.position.set(e.m.x,0,e.m.z);e.group.rotation.y=e.m.yaw;
  }
  if(id==='05-grapples') {
    water(20,-40,'brig',.40);g.ship.speed=0;g.anchorDown=true;g.crew=4;
    for(let i=0;i<3;i++){g.last=performance.now()-33.333;g.frame();}
    g.ship.yaw=g.wind.from;
    foe=g.merchants.spawnEscort(g.ship.x+Math.cos(g.ship.yaw)*8,g.ship.z-Math.sin(g.ship.yaw)*8,g.ship.yaw,'raider');
    const e=g.merchants.live.get(foe);e.m.speed=0;e.group.position.set(e.m.x,0,e.m.z);e.group.rotation.y=e.m.yaw;
    g.merchants.update=()=>{};g.navyCool.set(foe,1e9);
    for(let i=0;i<2;i++){g.last=performance.now()-33.333;g.frame();}
  }
  if(id==='06-musket'||id==='07-pistol'||id==='08-sword') {
    if(id==='06-musket'||id==='08-sword'||!g.adventure.active||g.adventure.battle.status!=='fighting') board(id==='08-sword'?'sword':'musket');
    g.adventure.weapon(id==='06-musket'?'musket':id==='07-pistol'?'pistol':'sword');
    g.adventure.battle.order=id==='08-sword'?'advance':'hold';
    g.adventure.aiming=false;
  }
  if(['09-hong-kong','10-japan','11-trade','12-upgrade'].includes(id)) {
    clearSea();const port=portDestination(id==='10-japan'?'nagasaki':'hong-kong');
    g.goTo(port.name);g.gold=1400;g.crew=1;g.setHull(hullById(id==='11-trade'?'cutter':'sloop'));
    skyT=DAY_LENGTH*.4;g.dayStart=skyT-g.t;g.geoClock=0;g.last=performance.now()-33.333;g.frame();
    g.adventure.ashore(port);const a=g.adventure;
    Object.assign(a.player,{x:0,z:id==='10-japan'?8:-5});a.yaw=0;a.pitch=.03;
    if(id==='11-trade'||id==='12-upgrade') {
      const service=a.layout.services.find(s=>s.id===(id==='11-trade'?'market':'yard'));
      Object.assign(a.player,{x:service.x,z:service.z});a.yaw=service.x>0?Math.PI/2:-Math.PI/2;
      a.use();
    }
  }
  for(let i=0;i<12;i++) tick(0,1,false);
  return {active:g.adventure.active,ready:g.adventure.ready,boardable:!!g.boardable};
}
export function tick(t,duration,action=true) {
  const u=t/duration,a=g.adventure;
  g.dayStart=skyT-g.t;g.encounterClock=1e9;g.saveClock=1e9;
  if(sea){Object.assign(g.seaBands,sea);setSeaBands(sea.swell,sea.chop);}
  if(kind==='01-ocean'||kind==='13-finale') {
    g.shipGroup.visible=true;g.captain.group.visible=true;
    orbit(u,kind==='01-ocean'?55:75,kind==='01-ocean'?14:18,angle+.6,8);
  }
  if(kind==='02-water') {
    const az=angle+.32;
    g.photoCam={x:g.ship.x,y:3.2,z:g.ship.z,lookAt:{x:g.ship.x+Math.sin(az)*200,y:4,z:g.ship.z+Math.cos(az)*200}};
    g.shipGroup.visible=false;g.captain.group.visible=false;
  }
  if(kind==='03-broadside'||kind==='04-cannons') {
    orbit(u,kind==='03-broadside'?53:38,kind==='03-broadside'?16:7,g.ship.yaw+2.65,3,Math.cos(g.ship.yaw)*17,-Math.sin(g.ship.yaw)*17);
    if(action&&t>.4&&g.gunCool<=0) {g.shotKind='round';g.fireGuns();event('cannon',t);}
  }
  if(kind==='05-grapples') {
    orbit(u,40,18,g.ship.yaw+2.1,3,4,0);
    if(action&&t>.15&&fired<0){g.onE();fired=0;}
  }
  if(['06-musket','07-pistol','08-sword'].includes(kind)&&a.ready&&a.battle.status==='fighting') {
    const b=a.battle,p=b.player;
    const target=b.actors.filter(o=>o.team==='enemy'&&o.hp>0).sort((x,y)=>Math.hypot(x.x-p.x,x.z-p.z)-Math.hypot(y.x-p.x,y.z-p.z))[0];
    a.keys.clear();
    if(target) {
      const distance=Math.hypot(target.x-p.x,target.z-p.z);
      let goal=target;
      if(kind==='08-sword')goal=boardingWaypoint(b.ground,p,target);
      a.yaw=Math.atan2(goal.x-p.x,goal.z-p.z);a.pitch=-.025;
      a.aiming=kind==='06-musket'&&t>.4&&t<5.1;
      if(kind==='08-sword'&&distance>1.65)a.keys.add('KeyW');
      if(action&&t>.8&&p.cool<=0) {a.fire();event(p.weapon,t);}
    } else if(b.phase==='secure') {
      const goal=boardingWaypoint(b.ground,p,{x:0,z:b.ground.bridges[0].z});
      a.yaw=Math.atan2(goal.x-p.x,goal.z-p.z);a.keys.add('KeyW');
    }
  }
  if(kind==='09-hong-kong'||kind==='10-japan') {
    a.keys.clear();a.keys.add('KeyW');a.yaw=Math.sin(u*Math.PI*2)*.18;a.pitch=.02;
  }
  g.last=performance.now()-1000/30;g.frame();
  return {hull:g.hullId,phase:a.battle?.phase,status:a.battle?.status,health:a.player?.hp,
    gunCool:g.gunCool,ownX:a.player?.x,enemyEdge:a.battle?.ground?.enemyEdge};
}
