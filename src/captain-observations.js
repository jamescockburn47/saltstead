import { worldToLatLon, dxWrap } from './earth.js';
import { solarState } from './skymath.js';

export class CaptainObservations {
  constructor(game,saved=null){this.g=game;this.run=saved?.run||null;this.sequence=saved?.sequence||0;this.routeKey=null;}
  snapshot(){return {run:this.run,sequence:this.sequence};}
  note(event){return this.g.captaincy.research.observe(event);}
  cast(){
    const g=this.g,below=g.mode==='below';
    if(below)g.mode='walk';
    g.heaveChipLog();
    if(below)g.mode='below';
  }
  logged(){
    const g=this.g;
    if(!this.run)this.run={id:`run-${++this.sequence}`,seconds:0,distance:0,heading:g.ship.yaw};
    return this.run;
  }
  fix(){
    const g=this.g,run=this.run;
    if(!run||run.seconds<10||run.distance<3||!g.reckoning)return;
    const actual=worldToLatLon(g.ship.x,g.ship.z),expected=worldToLatLon(g.reckoning.x,g.reckoning.z);
    this.note({eventId:`${run.id}-log`,type:'chip-log',runId:run.id,seconds:run.seconds,distance:run.distance,heading:run.heading});
    this.note({eventId:`${run.id}-fix`,type:'celestial-fix',runId:run.id,...actual});
    this.note({eventId:`${run.id}-course`,type:'charted-course',runId:run.id,expectedLat:expected.lat,expectedLon:expected.lon});
    g.say('The measured run, charted reckoning and observed fix are ready to compare in the cabin.',7);
    this.run=null;
  }
  update(dt){
    const g=this.g;
    if(this.run){this.run.seconds+=dt;this.run.distance+=Math.abs(g.ship.speed)*dt;}
    if(g.zone?.legend.id==='flying-dutchman'&&g.gloom>.35&&solarState(g.t+g.dayStart).nightness>.65){
      this.note({eventId:'cape-foul-night',type:'world-observation',site:'flying-dutchman',condition:'foul-night',...worldToLatLon(g.ship.x,g.ship.z)});
    }
    const key=g.course?`${g.course.lat}:${g.course.lon}`:null;
    if(key&&key!==this.routeKey&&g.route?.length){
      this.routeKey=key;const passes=[];
      for(const p of g.route){const ll=worldToLatLon(p.x,p.z);if(ll.lat>42&&ll.lat<52&&ll.lon>-60&&ll.lon<-42)passes.push('grand-banks');}
      this.note({eventId:`route-${++this.sequence}`,type:'route-plan',routeId:key,seconds:g.v2.forecast().etaSeconds||1,passes});
    }
  }
  catch(c,id){
    const ll=worldToLatLon(this.g.ship.x,this.g.ship.z);
    this.note({eventId:`catch-${id}`,type:'fishing-observation',ground:'grand-banks',species:c.name,...ll});
  }
  wreck(id){if(id==='mary-celeste')this.note({eventId:'mary-celeste-log',type:'wreck-log',source:id,detail:'night-apparition'});}
  submit(id){
    const g=this.g,entry=g.captaincy.research.list().find(c=>c.id===id);
    if(!entry?.finding)return {message:'The notes do not yet establish a finding.'};
    const result=g.v2.event({eventId:`finding:${id}:${g.career.operation?.id}`,type:'research-resolved',resolutionId:id,observedAtSea:true});
    return {message:result.error||'The observed finding has been entered with your orders.'};
  }
  resolve(id){
    const result=this.g.captaincy.research.resolve(id);
    if(result.ok){this.g.logEvent(result.finding.instruction);
      return {message:`${result.finding.instruction} The working finding is ready to use or present with current orders.`};}
    return {message:result.reason};
  }
}
