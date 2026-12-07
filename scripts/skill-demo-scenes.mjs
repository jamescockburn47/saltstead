// Recording-only adapter, loaded explicitly by capture-skill-demo.mjs in a guest context.
// Setup is staged; ticks use actual game rules and the real main loop.
import { hullById } from '../src/shipyard.js';
import { latLonToWorld } from '../src/earth.js';
import { DAY_LENGTH } from '../src/skymath.js';
import * as previousFilm from './trailer-scenes.mjs';

export const shots = [
  {id:'01-underway',seconds:7,title:'A ship to command',copy:'A real course. A helmsman at work.'},
  {id:'02-cabin',seconds:7,title:'A captain’s place aboard',copy:'Walk below to the chart room and working spaces.'},
  {id:'03-watch',seconds:10,title:'Hands have competing jobs',copy:'Repair parties consume timber while the ship sails.'},
  {id:'04-provisions',seconds:10,title:'Prepare the next passage',copy:'Buy food and fresh water at an admitted port.'},
  {id:'05-broadside',seconds:8,title:'Bring the guns to bear',copy:'A staged encounter. The game handles the damage.'},
  {id:'06-command',seconds:8,title:'Know your command',copy:'Inspect your chosen haven, faction duties and career requirements.',purpose:'orientation'},
  {id:'07-horizon',seconds:6,title:'Saltstead',copy:'Game-development skills · September 2026'},
];
let g, kind, start, sky, rival, homeStart;
export function init(){
  g=window.saltstead;homeStart={x:g.ship.x,z:g.ship.z,yaw:g.ship.yaw};previousFilm.init();
  g.warden=false;g.captainName='Captain Vale';g.shipName='The Resolute';
  g.music.setMuted(true);g.commandDesk.hide();
}
function clean(){
  if(g.adventure.active)g.adventure.leave();
  g.commandDesk.hide();g.portui.hide();g.signals.ui.hide();
  if(g.mode==='below')g.goUp();
  g.keys.clear();g.photoCam=null;g.course=null;g.route=null;g.port=null;
  g.boardAttempt=null;g.enemyGrapple=null;g.helmStopped=false;
  g.maps.worldOpen&&g.maps.toggleWorld();
  g.hull.hull=1;g.hull.rig=1;g.crippled=false;
  for(const e of g.merchants.live.values())g.scene.remove(e.group);
  g.merchants.live.clear();g.careerOps.abandon();g.career=g.careerOps.career;
}
function sail(){
  clean();g.setHull(hullById('brig'));g.crew=10;g.crewExperience=.5;
  Object.assign(g.ship,latLonToWorld(23.5,-83),{yaw:Math.PI/2,speed:3,trim:.6,rudder:0});
  g.aground=false;g.overLand=false;g.geoClock=0;g.mode='walk';g.anchorDown=false;
  g.weatherState='clear';g.weatherLock=true;g.gloom=0;
  sky=DAY_LENGTH*(6+.38);g.dayStart=sky-g.t;
  g.maps.onCourse(23.8,-83.5);
  if(!g.course)throw Error('Capture setup could not lay a safe course');
  g.captaincy.state.crew={tired:0,wounded:0};
  Object.assign(g.captaincy.state.stores,{food:15,water:15,repair:24});
  g.captaincy.setOrder('balanced');
}
export async function stage(id){
  kind=id;rival=null;
  document.getElementById('briefingclose')?.click();
  if(id==='05-broadside'){
    clean();await previousFilm.stage('03-broadside');g.warden=false;sky=g.dayStart+g.t;
    rival=[...g.merchants.live.values()][0];
  }else{
    sail();
    if(id==='02-cabin'){
      g.goBelow();const s=g.shipFrame.scale;
      g.cap.x=0;g.cap.z=-2.1*s;g.cam.yaw=0;g.cam.pitch=.12;
    }
    if(id==='03-watch'){
      g.hull.hull=.65;g.hull.rig=.55;g.captaincy.state.crew={tired:2,wounded:1};
      g.goBelow();g.commandDesk.show('crew');
    }
    if(id==='04-provisions'){
      Object.assign(g.ship,homeStart,{speed:0});g.course=null;g.route=null;g.geoClock=0;g.gold=200;
      for(let i=0;i<20;i++)step(0,false);
      g.putIn();
      g.commandDesk.show('stores');
      if(!g.v2.service('provisions',false))throw Error('Staged harbour cannot sell provisions');
    }
    if(id==='06-command')g.commandDesk.show('career');
    for(let i=0;i<18;i++)step(0,false);
  }
  if(g.commandDesk.open)g.commandDesk.root.querySelector('.desk-page').scrollTop=0;
  start=read();return start;
}
function camera(t){
  if(kind==='01-underway'||kind==='07-horizon'){
    const a=g.ship.yaw+2.4+t*.018;
    g.photoCam={x:g.ship.x+Math.sin(a)*41,y:11,z:g.ship.z+Math.cos(a)*41,
      lookAt:{x:g.ship.x,y:4,z:g.ship.z}};
  }
  if(kind==='02-cabin'){
    g.cam.yaw=.035*Math.sin(t*.35);g.cam.pitch=.09;
    g.keys.clear();if(t>.5&&t<1.1&&!g.commandDesk.open)g.keys.add('KeyW');
  }
  if(kind==='06-command'){
    const page=g.commandDesk.root.querySelector('.desk-page');
    page.scrollTop=(page.scrollHeight-page.clientHeight)*Math.max(0,Math.min(1,t-4));
  }
}
export function step(t,active=true){
  if(kind==='05-broadside')return previousFilm.tick(t,8,active);
  camera(t);g.dayStart=sky-g.t;g.encounterClock=1e9;g.saveClock=1e9;
  g.last=performance.now()-1000/30;g.frame();
  return read();
}
export function read(){
  const r=g.captaincy.report();
  return {mode:g.mode,course:!!g.course,position:{x:g.ship.x,z:g.ship.z},
    speed:g.ship.speed,order:g.captaincy.state.order,hull:g.hull.hull,rig:g.hull.rig,
    repair:r.stores.repair,food:r.stores.food,water:r.stores.water,gold:g.gold,
    crew:g.crew,home:g.career.home,enemyHull:rival?.dmg?.hull??null,gunCool:g.gunCool,
    desk:g.commandDesk.open,tab:g.commandDesk.tab,faction:g.faction,
    message:g.commandDesk.root.querySelector('.desk-message').textContent};
}
export function verify(){
  const end=read(),moved=Math.hypot(end.position.x-start.position.x,end.position.z-start.position.z);
  const checks=[];
  if(['01-underway','03-watch','07-horizon'].includes(kind))checks.push(['actual sailing continued',moved>1]);
  if(kind==='02-cabin')checks.push(['station interaction opened papers',end.desk]);
  if(kind==='03-watch')checks.push(['repair selected',end.order==='repair'],['materials consumed',end.repair<start.repair],['hull improved',end.hull>start.hull]);
  if(kind==='04-provisions')checks.push(['purchase charged gold',end.gold<start.gold],['food increased',end.food>start.food],['water increased',end.water>start.water]);
  if(kind==='05-broadside')checks.push(['enemy damaged',end.enemyHull!==null&&end.enemyHull<start.enemyHull]);
  if(kind==='06-command')checks.push(['chosen pirate command visible',end.desk&&end.tab==='career'&&end.faction==='pirate'&&end.home==='port-royal'
    &&g.commandDesk.root.querySelector('.desk-page').textContent.includes('Port Royal')]);
  return {start,end,moved,checks,pass:checks.every(([,ok])=>ok)};
}
