import * as THREE from 'three';
import { CaptainRuntime } from './captain-runtime.js';
import { CaptainDesk } from './captain-desk.js';
import { CaptainObservations } from './captain-observations.js';
import { captainLayout, nearestCaptainStation } from './captain-layout.js';
import { acceptCareer, createCareer, recordCareerEvent, careerHullAccess } from './career.js';
import { SERVICE_PLACES, portAccess, serviceAllowed, nearestAdmittedPort, truceAt } from './port-policy.js';
import { storyHullAccess } from './story.js';
import { SignalRuntime } from './signal-runtime.js';
import { SignalUI, buildSignalRig, setSignalRig } from './signal-ui.js';
import { worldToLatLon, latLonToWorld, dxWrap, coastDistGame, gaitFactor } from './earth.js';
import { seaLeg } from './searoute.js';
import { solarState } from './skymath.js';
import { speedFactor } from './combat.js';
import { profileFor } from './traffic-profile.js';
import { CareerRuntime } from './career-runtime.js';
import { updateSeaEngagements } from './sea-engagements.js';
import { FISH_SPEED, catchFor } from './fishing.js';
import { acceptV2State } from './voyage-v2-state.js';
import { QuarryPilot } from './quarry-pilot.js';
import { VictuallingUI } from './victualling-ui.js';
import { PRIZE_CREW } from './fleet.js';

export function nearestService(lat,lon){
  const p=latLonToWorld(lat,lon);let best=null;
  for(const haven of SERVICE_PLACES){const w=latLonToWorld(haven.lat,haven.lon),dist=Math.hypot(dxWrap(p.x,w.x),p.z-w.z);if(!best||dist<best.dist)best={haven,dist};}
  return best;
}
export class VoyageV2 {
  constructor(g,save){
    this.g=g;g.career=acceptCareer(save?.career||createCareer(g.faction,g.startingPort),g.faction);
    this.state=acceptV2State(save?.v2);
    if(this.state.traffic)g.merchants.restoreTraffic(this.state.traffic);
    g.captaincy=new CaptainRuntime(g,save?.captaincy);this.research=new CaptainObservations(g,this.state.observations);
    this.cap=g.captaincy.report();this.observeClock=0;this.observable=[];
    g.signals=new SignalRuntime({contacts:()=>this.observable,player:()=>g.ship,
      eligibleSupport:c=>g.faction==='navy'&&g.career.commission==='active'&&(c.type==='navy'||['trader','indiaman'].includes(c.type)),
      canEngage:(_,target)=>this.canAttack(target,'fire',false),
      setIntent:(id,intent)=>{g.merchants.setSupportIntent(id,intent);if(intent?.mode==='pursue')g.assist.set(id,intent.target.id);else g.assist.delete(id);},
      receiveSupplies:(payload,id)=>{const result=g.captaincy.receiveSupplies(payload,id),amount=Object.values(result.accepted||{}).reduce((a,b)=>a+b,0);
        if(amount>0){const donor=g.merchants.live.get(id.replace(/^signal:/,''))?.m;if(donor?.stocks)for(const k of ['food','water','repair'])donor.stocks[k]=Math.max(0,donor.stocks[k]-result.accepted[k]);}if(amount>0)this.event({type:'support-transfer',eventId:`${id}:${++this.state.sequence}`,responderId:id.replace(/^signal:/,''),amount,goodsMoved:true,completed:true});return result;},
    },save?.signals);
    g.signals.ui=new SignalUI({runtime:g.signals,context:()=>this.signalContext()});
    this.rig=buildSignalRig();this.attach();g.commandDesk=new CaptainDesk(g);
    g.careerOps=new CareerRuntime(g,g.career);
    g.maps.setContext?.(g.faction,g.career);
    const button=document.createElement('button');button.id='portstores';button.textContent='Chandler · provisions and repair stores';
    button.onclick=()=>g.commandDesk.show('stores');g.portui.btnLeave.before(button);
    const orders=document.createElement('button');orders.id='portorders';orders.textContent='Command · operations and career';orders.onclick=()=>g.commandDesk.show('career');button.before(orders);
    this.quarryPilot=new QuarryPilot(g);this.victualling=new VictuallingUI(g);
  }
  snapshot(){return {...this.state,observations:this.research.snapshot(),traffic:this.g.merchants.trafficState().slice(-400)};}
  attach(){const g=this.g;g.shipGroup.add(this.rig.group);this.rig.group.position.set(-.8*g.shipFrame.scale,g.shipFrame.deck.y,0);this.layout=captainLayout(g.spec,!!g.hullDef.below);}
  hullAccess(id){const g=this.g,a=storyHullAccess(g.story,id,g.hullId),c=careerHullAccess(g.career,id,g.hullId);return a.allowed?a:c.allowed?c:{allowed:false,reason:`${c.reason} Or earn the corresponding Atlas charter.`};}
  service(kind,announce=true){const g=this.g,p=g.port;
    const result=p&&p.dist<=900&&Math.abs(g.ship.speed)<2?serviceAllowed(p.haven.id,g.faction,g.career,kind):null;
    const allowed=!!result?.allowed;if(!allowed&&announce)g.say(result?.reason||'Enter an admitted harbour and heave to for service.',6);return allowed;
  }
  canAttack(target,action='fire',announce=true){
    const g=this.g,p=g.port;if(!p)return true;
    const m=target?.m||target,port=latLonToWorld(p.haven.lat,p.haven.lon);
    const dist=m?Math.hypot(dxWrap(port.x,m.x),port.z-m.z):Infinity;
    const allowed=!truceAt(p.haven.id,p.dist)&&!truceAt(p.haven.id,dist);
    if(!allowed&&announce)g.say('HARBOUR TRUCE — clear the protected quay before opening hostilities.',6);return allowed;
  }
  applyResult(result){const g=this.g;if(!result)return result;g.career=result.career||g.career;
    if(g.careerOps)g.careerOps.career=g.career;
    if(result.reward){g.gold+=result.reward.gold;g.say(`${result.mission.name} completed · ${result.reward.gold} doubloons. Your next orders are at the captain’s desk.`,10);g.logEvent(`Career operation completed: ${result.mission.name}`);}
    if(result.misconduct){g.say(`ADMIRALTY ACCOUNT — ${result.misconduct.kind}. Commission ${g.career.commission}; standing ${g.career.standing}.`,9);g.logEvent(`Merchant protection breached: ${result.misconduct.kind}`);if(g.career.commission!=='active')g.signals.cancel();}
    g.maps.setContext?.(g.faction,g.career);return result;
  }
  event(event){const g=this.g;return this.applyResult(event.type==='misconduct'?recordCareerEvent(g.career,event):g.careerOps.report(event));}
  operationAction(id){const g=this.g;
    if(id==='chart-destination'){
      const destination=g.careerOps.career.operation?.destination;
      if(!destination)return {message:'There is no commissioned destination.'};
      g.commandDesk.hide();g.maps.onCourse(destination.lat,destination.lon);
      if(!g.maps.worldOpen)g.maps.toggleWorld();return {message:`Commissioned destination: ${destination.name}.`};
    }
    if(!['accept','abandon'].includes(id))return {message:'Unknown operation action.'};
    if(id==='accept'&&!this.service('career-board'))return {message:'Enter your command harbour for orders.'};
    const result=this.applyResult(id==='accept'?g.careerOps.accept():g.careerOps.abandon());
    return {message:result.error||(id==='accept'?'Orders accepted. Your operation ships are marked on the chart.':'Operation abandoned. Return home for fresh orders.')};
  }
  conduct(m,sank=false,kind='protectedDamage'){
    if(this.g.faction==='navy'&&['trader','indiaman'].includes(m?.type))this.event({type:'misconduct',eventId:`incident:${m.id}:${++this.state.sequence}`,incidentId:`${m.id}:${sank?'sunk':kind}`,kind:sank?'protectedSinking':kind});
  }
  playerDamage(m,before,after){this.state.damage[m.id]=(this.state.damage[m.id]||0)+Math.max(0,before.hull-after.hull);}
  defeated(m,captured=false,assistantId=null){if(!m)return;this.event({type:'hostile-defeated',eventId:`defeat:${m.id}`,targetId:m.id,assistantId,targetFaction:m.type==='raider'?'pirate':m.type==='navy'?'navy':'merchant',lawful:m.type==='raider',contribution:captured?1:Math.min(1,(this.state.damage[m.id]||0)/.78),missionForce:!!m.missionForce,namedFlagship:!!m.namedFlagship});}
  loot(m){
    const g=this.g,id=m.id,profile=profileFor(m),offered=m.stocks||{food:8+profile.crew*2,water:10+profile.crew*2,repair:2};
    const r=g.captaincy.report(),take=Object.fromEntries(Object.keys(offered).map(k=>[k,Math.min(offered[k],Math.max(0,r.capacity[k]-r.stores[k]))]));
    const claim=g.captaincy.claimLoot({id,available:offered,take});if(claim.ok){m.stocks=claim.remaining;this.event({type:'stores-secured',eventId:`secured:${id}`,targetId:id,amount:Object.values(take).reduce((a,b)=>a+b,0)});}
    this.research.wreck(m.legendOrigin);this.conduct(m,false,'coerciveSeizure');this.defeated(m,true);
    if(g.faction==='navy'&&m.missionForce&&m.type==='raider'){const prisoners=Math.max(2,Math.min(4,m.crew||2));this.event({type:'crew-rescued',eventId:`prisoners:${id}`,count:prisoners,fromDanger:true,rescuedFrom:[{sourceId:id,count:prisoners}]});}
    this.state.pendingPrize={id,targetId:id,targetRole:profile.id==='supply-trader'?'supply':profile.id==='coaster'?'coaster':m.type,targetClass:profile.hullKey,targetFaction:m.type==='navy'?'navy':m.type==='raider'?'pirate':'merchant',capturedAtSea:true,afloat:true,offshoreDistance:g.coastDist,namedFlagship:!!m.namedFlagship};
  }
  captured(){if(this.state.pendingPrize){this.state.prizes.push(this.state.pendingPrize);this.state.pendingPrize=null;}}
  sellPrizes(){const portId=this.g.port.haven.id,prizes=this.state.prizes;this.state.prizes=[];for(const prize of prizes)this.event({...prize,type:'prize-delivered',eventId:`delivered:${prize.id}`,portId});this.g.careerOps?.update?.(0);}
  arrival(){return this.applyResult(this.g.careerOps.arrive(this.g.port.haven.id));}
  signalContext(){return {daylight:solarState(this.g.t+this.g.dayStart).nightness<.5,visibility:Math.max(.08,1-this.g.gloom),innerTruce:truceAt(this.g.port?.haven.id,this.g.port?.dist),now:this.g.t};}
  update(dt){
    const g=this.g,active=!g.portui.open&&!g.adventure.active;
    this.observeClock-=dt;if(this.observeClock<=0){this.observeClock=.8;
      const vis=Math.max(.08,1-g.gloom),range=Math.max(2600,3200*vis),optical=vis<.22?45:3200*vis;
      this.observable=g.merchants.sails().filter(m=>Math.hypot(dxWrap(g.ship.x,m.x),m.z-g.ship.z)<range).map(m=>{const d=Math.hypot(dxWrap(g.ship.x,m.x),m.z-g.ship.z);return {...m,name:`${profileFor(m).name} · ${Math.round(d)} m`,observed:true,visible:d<=optical,audible:d<=2600,lineClear:seaLeg(g.ship.x,g.ship.z,m.x,m.z,0),observedAt:g.t};});
    }
    const ll=worldToLatLon(g.ship.x,g.ship.z),fish=catchFor(Math.floor(g.t/90),ll.lat,ll.lon);
    this.cap=g.captaincy.update(dt,{activeSea:active,atPort:g.portui.open,prizeCrew:g.fleet.size()*PRIZE_CREW,fishingAllowed:g.ship.speed<=FISH_SPEED&&!g.overLand,fishingGround:{name:fish.name,value:fish.value,portions:Math.max(2,Math.ceil(fish.value/3))}});
    for(const m of this.cap.messages||[])g.say(m,7);
    if(g.portui.open)this.victualling.refresh();
    if(active){this.quarryPilot.update(dt);this.research.update(dt);g.signals.update(dt,this.signalContext());g.careerOps.update(dt);g.career=g.careerOps.career;
      for(const [id,e]of g.merchants.live){if(g.signals.view()?.recipientId===id)continue;const intent=g.careerOps.intentFor(id);if(e.m.missionForce)g.merchants.setSupportIntent(id,intent?{...intent,playerYaw:g.ship.yaw,playerSpeed:g.ship.speed,playerBeam:g.spec.beam}:null);}
      updateSeaEngagements(g,dt);
    }
    for(const e of g.signals.consumeEvents())g.say(e.message,7);
    setSignalRig(this.rig,g.signals.view(),g.t);g.commandDesk.update(dt);
    const interior=g.shipGroup.getObjectByName('captain-interior');interior?.userData.setStocks?.(Object.fromEntries(['food','water','repair'].map(k=>[k,this.cap.stores[k]/this.cap.capacity[k]])));
    if(g.mode==='below')this.station=nearestCaptainStation(this.layout,g.cap,'below');
  }
  forecast(){
    const g=this.g;if(!g.route?.length||!g.course)return g.captaincy.forecast({reachable:false});
    let p=g.ship,seconds=0;
    for(const q of g.route.slice(g.routeLeg||0)){
      const distance=Math.hypot(dxWrap(p.x,q.x),q.z-p.z),ll=worldToLatLon((p.x+q.x)/2,(p.z+q.z)/2),gait=gaitFactor(coastDistGame(ll.lat,ll.lon));
      const pace=Math.max(.5,g.spec.maxSpeed*.5*speedFactor(g.hull)*g.fac.speedMult*Math.max(.35,Math.min(1,g.wind.speed/10)));
      seconds+=distance/(pace*Math.max(1,gait));p=q;
    }
    return g.captaincy.forecast({seconds,prizeCrew:g.fleet.size()*PRIZE_CREW,label:g.course.label});
  }
  restock(target){if(!this.service('provisions'))return;return this.g.captaincy.restock(target,{seconds:this.forecast().etaSeconds||600});}
  chartShip(ship){this.quarryPilot.start(ship);if(!this.g.maps.worldOpen)this.g.maps.toggleWorld();}
  rescue(){const g=this.g;if(g.captaincy.state.distress.status!=='awaiting-assistance')return {message:'Distress passage is available only when the ship has exhausted its reserves.'};
    const ll=worldToLatLon(g.ship.x,g.ship.z),port=nearestAdmittedPort(ll.lat,ll.lon,g.faction,g.career,'provisions');
    const w=latLonToWorld(port.haven.lat,port.haven.lon),spot=g.findAnchorage(w.x,w.z);
    if(!spot)return {message:'No safe arrival berth has been found; remain afloat and seek local help.'};
    const result=g.captaincy.distressAssist();g.gold=Math.floor(g.gold*.75);Object.assign(g.ship,spot,{speed:0,rudder:0});g.course=null;g.route=null;g.maps.course=null;g.geoClock=0;g.signals.cancel();g.commandDesk.hide();g.logEvent(`Distress passage accepted to ${port.haven.name}`);return result;
  }
  belowCamera(){const g=this.g;if(g.mode!=='below')return;
    g.shipGroup.updateMatrixWorld();const eye=g.shipGroup.localToWorld(new THREE.Vector3(g.cap.x,g.holdFrame.y+1.52,g.cap.z));
    const cp=g.cam.pitch,yaw=g.cam.yaw;const direction=new THREE.Vector3(-Math.sin(yaw)*Math.cos(cp),-Math.sin(cp),-Math.cos(yaw)*Math.cos(cp)).transformDirection(g.shipGroup.matrixWorld);
    g.camera.position.copy(eye);g.camera.up.set(0,1,0);g.camera.lookAt(eye.clone().add(direction));g.captain.group.visible=false;
  }
}
