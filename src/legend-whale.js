// Render the charging whale at the collision state's world position.
import * as THREE from 'three';
import {waveHeight} from './waves.js';

export class LegendWhale {
  constructor(scene) {
    this.group=new THREE.Group(); scene.add(this.group);
    const skin=new THREE.MeshPhongMaterial({color:0xd0d5ce,shininess:55});
    const dark=new THREE.MeshPhongMaterial({color:0x7c9191,shininess:45});
    const eye=new THREE.MeshPhongMaterial({color:0x101f25,shininess:80});
    const ball=(x,y,z,sx,sy,sz,mat=skin)=>{
      const m=new THREE.Mesh(new THREE.SphereGeometry(1,32,20),mat);
      m.position.set(x,y,z); m.scale.set(sx,sy,sz); this.group.add(m); return m;
    };
    ball(0,-1,0,3.6,3.3,12); ball(0,-.4,8,3.4,3.1,6);
    ball(0,-.6,-11,1.8,1.7,6);
    for(const s of [-1,1]) {
      const fin=ball(s*4,-1,-1,4,.45,1.7); fin.rotation.y=s*.45;
      const tail=ball(s*2.8,-.3,-16,3.6,.5,1.9); tail.rotation.y=s*-.24;
      ball(s*3.15,.3,9,.25,.24,.32,eye);
      // Old harpoon scars across the brow, visibly different from an ambient whale.
      for(let i=0;i<4;i++) {
        const scar=ball(s*(1.8+i*.3),1.8-i*.3,8+i*.5,.1,.11,1.6,dark); scar.rotation.y=s*.35;
      }
      // Rusted broken harpoon shafts & trailing hemp ropes embedded in Mocha Dick's flanks.
      const iron=new THREE.MeshPhongMaterial({color:0x3f322a,shininess:22});
      const rope=new THREE.MeshPhongMaterial({color:0xa89268});
      for(let h=0;h<2;h++) {
        const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.06,.08,3.6,6),iron);
        shaft.position.set(s*(2.7-h*.4),2.1+h*.3,3-h*4.5); shaft.rotation.set(-.5,0,s*.55);
        const line=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,5.2,5),rope);
        line.position.set(s*(3.4-h*.4),1.4+h*.2,0.5-h*4.5); line.rotation.x=Math.PI/2.2;
        this.group.add(shaft, line);
      }
    }
    const spoutMaterial=new THREE.MeshBasicMaterial({color:0xe3ffff,transparent:true,opacity:.65,depthWrite:false});
    this.spout=new THREE.Group(); this.group.add(this.spout);
    for(let i=0;i<24;i++) {
      const m=new THREE.Mesh(new THREE.SphereGeometry(.13,6,4),spoutMaterial),u=i/24,a=i*2.4;
      m.position.set(Math.sin(a)*u,3+u*13,8+Math.cos(a)*u); m.scale.y=3; this.spout.add(m);
    }
    const vertices=[];
    for(let i=0;i<180;i++) { const u=i/180,a=i*2.399; vertices.push(Math.sin(a)*(1+u*3),Math.sin(i*1.7)*.1,-u*60); }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    this.wake=new THREE.Points(g,new THREE.PointsMaterial({color:0xc8eee9,size:1.3,transparent:true,opacity:.3,depthWrite:false}));
    scene.add(this.wake);
    this.group.visible=this.wake.visible=false;
  }
  update(state,t) {
    const on=state&&state.phase!=='idle'; this.group.visible=!!on; this.wake.visible=!!on;
    if(!on) return;
    const wy=waveHeight(state.x,state.z,t), sinking=state.phase==='recover'?Math.min(9,state.time*.8):0;
    this.group.position.set(state.x,wy-sinking,state.z); this.group.rotation.y=state.yaw;
    this.spout.visible=state.phase==='tell';
    this.spout.scale.y=.8+.2*Math.sin(t*4);
    this.wake.position.set(state.x,wy+.15,state.z);
    this.wake.rotation.y=state.yaw; this.wake.material.opacity=state.phase==='charge'?.4:.08;
  }
}
