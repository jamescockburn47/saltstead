// Runtime adapter for visible, geographically anchored legend encounters.
import * as THREE from 'three';
import { buildShip } from './ship.js';
import { hullById } from './shipyard.js';
import { waveHeight } from './waves.js';
import { zoneOf, dutchmanPos } from './legendfx.js';
import { LegendSceneryLayer } from './legend-scenery-layer.js';
import { LegendWhale } from './legend-whale.js';

export class LegendLayer {
  constructor(scene) {
    this.scene=scene; this.sites=new LegendSceneryLayer(scene); this.whale=new LegendWhale(scene);
    this.cape=zoneOf('flying-dutchman');
    const definition=hullById('brig'); this.ghostSpec=definition.spec;
    const ghost=buildShip(definition);
    ghost.group.traverse(o=>{
      if(!o.isMesh||!o.material) return;
      o.material=o.material.clone(); o.material.transparent=true; o.material.opacity=.84;
      if(o.material.color) o.material.color.lerp(new THREE.Color(0x8fe8c0),.52);
      if(o.material.emissive) o.material.emissive.set(0x1d4a38);
    });
    ghost.group.visible=false; scene.add(ghost.group); this.ghost=ghost; this.ghostOn=false;
  }
  update(t,px,pz,dutchmanOn,whaleState=null) {
    this.sites.update(t,px,pz);
    this.whale.update(whaleState,t);
    this.ghostOn=!!(this.cape&&dutchmanOn&&Math.hypot(this.cape.x-px,this.cape.z-pz)<this.cape.r+1600);
    this.ghost.group.visible=this.ghostOn;
    if(this.ghostOn) {
      const p=dutchmanPos(t,this.cape.x,this.cape.z,this.cape.r);
      this.ghost.group.position.set(p.x,waveHeight(p.x,p.z,t)-.3,p.z);
      const yaw=p.yaw;
      this.ghost.group.rotation.y=yaw;
      this.ghost.setSail(yaw,.5,yaw-2.4,.8);
      this.dutchman={x:p.x,z:p.z,yaw,speed:6.5,length:this.ghostSpec.length,beam:this.ghostSpec.beam};
    } else this.dutchman=null;
  }
  contacts() { return this.dutchman?[{x:this.dutchman.x,z:this.dutchman.z}]:[]; }
}
