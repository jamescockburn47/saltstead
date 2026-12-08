// Procedural story landmarks. These are sea setpieces, not new walkable terrain.
import * as THREE from 'three';
import { portArt, batchPort } from './port-art.js';
import { ZONE_R } from './legendfx.js';

export function buildLegendScenery(id) {
  const root = new THREE.Group(), stonework = new THREE.Group(); root.add(stonework);
  const art = portArt(stonework), moving = [];
  const stone = art.material('stone', 0xbfc4bb), dark = art.material('plaster', 0x343f40);
  const gold = new THREE.MeshStandardMaterial({ color: 0xc99843, metalness: .68, roughness: .36 });
  const bone = art.material('plaster', 0xe2d1b2), wood = art.material('wood', 0x906d4b);
  const green = art.material('plaster', 0x6f9861);
  const granite = art.material('plaster', 0xbcbab1);
  const glow = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .7, depthWrite: false });
  const aqua = glow(0x7cfff2), foam = glow(0xd5f6ed), red = glow(0xec8154);
  function ball(x,y,z,sx,sy,sz,mat=stone,parent=stonework) {
    const o=art.mesh(new THREE.SphereGeometry(1,20,14),mat,x,y,z,parent); o.scale.set(sx,sy,sz); return o;
  }
  function rock(x,z,h=8) {
    const o=art.mesh(new THREE.DodecahedronGeometry(1,1),granite,x,h*.4-1,z);
    o.scale.set(h*.7,h*.6,h*.58); o.rotation.set(.12,x*.04,.15); return o;
  }
  function line(points,mat=wood,r=.16,parent=stonework) {
    return art.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),32,r,8,false),mat,0,0,0,parent);
  }
  function ring(r,w,y,mat=foam,parent=stonework) {
    const o=art.mesh(new THREE.RingGeometry(r-w,r,96),mat,0,y,0,parent); o.rotation.x=-Math.PI/2; o.material.side=THREE.DoubleSide; return o;
  }
  function pillars(x,z,w=14,h=12,mat=stone) {
    for(const side of [-1,1]) {
      art.cylinder(x+side*w/2,h/2,z,1.1,1.4,h,mat);
      art.box(x+side*w/2,.4,z,3,.8,3,mat);
      art.box(x+side*w/2,h,z,3,.8,3,mat);
    }
    art.box(x,h+1,z,w+4,1.4,3,mat);
  }
  function wreck(x,z,yaw=0,pale=false) {
    const g=new THREE.Group(); stonework.add(g); g.position.set(x,-.1,z); g.rotation.set(.08,yaw,.17);
    const mat=pale?bone:wood;
    for(let i=0;i<15;i++) {
      const zz=(i-7)*1.8, w=3.6*Math.sqrt(Math.max(.1,1-(zz/15)**2));
      line([[-w,1,zz],[-w*.8,-1.1,zz],[0,-2.3,zz],[w*.8,-1.1,zz],[w,1,zz]],mat,.2,g);
    }
    for(const side of [-1,1]) line([[0,1,-14],[side*3.8,1,0],[0,1,14]],mat,.35,g);
    for(const zz of [-5,5]) {
      const mast=art.cylinder(0,5,zz,.18,.35,12,mat,g); mast.rotation.z=zz*.025;
      const spar=art.cylinder(0,9,zz,.14,.14,10,mat,g); spar.rotation.z=Math.PI/2;
      line([[-4,9,zz],[0,2,zz+5],[4,9,zz]],bone,.06,g);
    }
  }
  function lantern(x,y,z,color=aqua) {
    art.cylinder(x,y-1,z,.65,.8,2,gold); ball(x,y+.3,z,.65,.9,.65,color);
  }
  function figure(x,y,z,seal=false) {
    if(seal) { ball(x,y,z,1.3,.8,2.5,dark); ball(x,y+.8,z+1.5,.8,.9,.8,dark); }
    else {
      // Seated sea-woman: face, hair, bent arms and a coiled tail on the rock.
      ball(x,y+1.5,z,.65,1.2,.5,bone); ball(x,y+3.2,z,.48,.62,.5,bone);
      ball(x,y+3.35,z-.18,.55,.65,.46,dark);
      for(const s of [-1,1]) {
        ball(x+s*.18,y+3.3,z+.47,.07,.06,.04,dark);
        line([[x+s*.5,y+2.3,z],[x+s*.95,y+1.3,z+.2],[x+s*.65,y+.6,z+.6]],bone,.17);
      }
      line([[x,y+.5,z],[x+1,y-.2,z+1],[x+2,y-.8,z+1.6],[x+3,y-1,z+1]],green,.5);
    }
  }
  function spray(x,z,height=13) {
    const g=new THREE.Group(); root.add(g); g.position.set(x,0,z);
    for(let i=0;i<32;i++) {
      const a=i*2.399, yy=(i%9)/9*height;
      ball(Math.sin(a)*yy*.16,yy,Math.cos(a)*yy*.16,.14,.6,.14,foam,g);
    }
    moving.push({kind:'spray',object:g});
  }
  if(['corryvreckan','maelstrom','charybdis'].includes(id)) {
    // Recessed dark vortex funnel + tiered whitewater spirals + circling driftwood timbers.
    const g=new THREE.Group(); root.add(g);
    const radius=ZONE_R[id];
    const vortexGeo=new THREE.CylinderGeometry(radius*0.24, radius*0.03, 18, 36, 1, true);
    const vortexMat=new THREE.MeshPhongMaterial({color:0x071822,emissive:0x02080d,shininess:90,side:THREE.DoubleSide,transparent:true,opacity:0.9});
    const funnel=new THREE.Mesh(vortexGeo,vortexMat); funnel.position.y=-8.8; g.add(funnel);
    for(const [rr,yy] of [[radius*0.24,-0.2],[radius*0.16,-3.2],[radius*0.09,-6.4]]) ring(rr,rr*0.14,yy,foam,g);
    for(let d=0;d<8;d++) {
      const a=d*Math.PI/4, dr=radius*(0.28+0.32*(d%3)/2);
      const timber=art.box(Math.sin(a)*dr,0.15,Math.cos(a)*dr,0.6,0.35,4.2,wood,g);
      timber.rotation.y=a+Math.PI/2; timber.rotation.z=0.14;
    }
    for(let a=0;a<6;a++) {
      const pts=[];
      for(let i=0;i<60;i++) { const u=i/59,r=radius*(.12+u*.83),ang=a*Math.PI/3+u*3;
        pts.push([Math.sin(ang)*r,.3+Math.sin(u*15)*.15,Math.cos(ang)*r]); }
      line(pts,foam,1.1,g);
    }
    const flecks=[];
    for(let i=0;i<1200;i++) { const u=(i%200)/200,arm=Math.floor(i/200),r=radius*(.12+u*.83);
      const a=arm*Math.PI/3+u*3+Math.sin(i*8.3)*.015;
      flecks.push(Math.sin(a)*r,.5+Math.sin(i*4.3)*.15,Math.cos(a)*r); }
    const fg=new THREE.BufferGeometry(); fg.setAttribute('position',new THREE.Float32BufferAttribute(flecks,3));
    g.add(new THREE.Points(fg,new THREE.PointsMaterial({color:0xe7ffff,size:2.5,transparent:true,opacity:.48,depthWrite:false})));
    moving.push({kind:'whirl',object:g});
    if(id==='charybdis') { for(const s of [-1,1]) { rock(s*74,15,19); pillars(s*74,15,10,14); } }
    if(id==='maelstrom') for(let i=0;i<7;i++) rock(180+i*10,-50+i*12,12+i*3);
  } else if(id==='umibozu') {
    const g=new THREE.Group(); root.add(g);
    const wet=new THREE.MeshPhongMaterial({color:0x18272c,specular:0x859faa,shininess:105});
    const hollow=new THREE.MeshPhongMaterial({color:0x03090c,shininess:50});
    ball(0,7,0,15,18,11,wet,g); ball(0,-2,-3,28,9,16,wet,g);
    // A face sculpted into the shadow: lids/brow shelter the eyes; nose and
    // mouth catch sparse wet highlights without turning it into a cartoon.
    for(const s of [-1,1]) {
      ball(s*4.7,12.7,10.5,2.4,1.1,.9,hollow,g);
      ball(s*4.7,12.6,11.25,1.25,.32,.25,aqua,g);
      line([[s*2,13.1,11.7],[s*4.2,14.3,11.1],[s*7.2,13.7,9.3]],wet,.75,g);
      line([[s*2.4,11.9,11.4],[s*4.7,11.5,11.4],[s*6.7,12,10]],wet,.3,g);
      line([[s*10,9,7.8],[s*9.2,6.4,8.9],[s*6.4,3.8,9.3]],hollow,.19,g);
    }
    ball(0,9.3,10.4,1.6,3.7,1.75,wet,g);
    ball(0,3.8,8.8,5.2,2.3,2.1,wet,g);
    line([[-4.8,5.9,9.8],[-2.5,5.5,10.8],[0,5.3,11.2],[2.5,5.5,10.8],[4.8,5.9,9.8]],hollow,.28,g);
    const mist=new THREE.Group(); root.add(mist);
    const canvas=document.createElement('canvas'); canvas.width=canvas.height=64;
    const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(32,32,2,32,32,31);
    gradient.addColorStop(0,'rgba(208,231,237,.8)'); gradient.addColorStop(1,'rgba(208,231,237,0)');
    ctx.fillStyle=gradient; ctx.fillRect(0,0,64,64);
    const mistTexture=new THREE.CanvasTexture(canvas);
    const mistMat=new THREE.MeshBasicMaterial({map:mistTexture,transparent:true,opacity:.28,depthWrite:false,side:THREE.DoubleSide});
    for(let i=0;i<18;i++) { const a=i*2.399,r=21+i%4*3;
      const puff=art.mesh(new THREE.PlaneGeometry(15,5+i%3),mistMat,Math.sin(a)*r,1+i%3*.6,Math.cos(a)*r,mist);
      puff.rotation.y=a; }
    moving.push({kind:'mist',object:mist});
    moving.push({kind:'breathe',object:g}); ring(34,1,.3); ring(43,.6,.2);
  } else if(id==='sirens'||id==='selkie-skerries') {
    for(let i=0;i<5;i++) { const x=(i-2)*14,z=Math.sin(i*1.7)*10; rock(x,z,6+i%3*3);
      figure(x,(6+i%3*3)*.8-1,z,id==='selkie-skerries'); if(i%2===0) lantern(x-3,6,z); }
    if(id==='sirens') { pillars(0,-15,17,15); for(let i=0;i<5;i++) line([[-3+i*1.5,3,-15],[-3+i*1.5,12,-15]],gold,.06); }
  } else if(id==='fountain-of-youth') {
    ring(22,5,.2,aqua); ring(13,1,.5,gold); pillars(-17,-12,10,12); pillars(17,-12,10,12);
    for(let i=0;i<12;i++) { const a=i*Math.PI/6; art.cylinder(Math.sin(a)*14,-.7,Math.cos(a)*14,1,1.2,3,stone); }
    spray(0,0,18); for(const s of [-1,1]) lantern(s*12,3,8);
  } else if(id==='ryugu') {
    // The drowned palace's upper roofs and gate break the surface; divers go below.
    const jade=art.material('roof',0x336b64), cinnabar=art.material('wood',0x813e32);
    // An old masonry platform is rooted in a reef; stairs descend below water.
    // The roofline is the visible part of a drowned complex, not a hovering prop.
    art.box(0,-1.5,-3,37,6,47,stone);
    art.box(0,1.2,-6,33,1.2,36,stone);
    for(let i=0;i<8;i++) art.box(0,1.7-i*.5,11+i*2,12,.65,3,stone);
    for(const s of [-1,1]) {
      for(let i=0;i<8;i++) {
        const z=-24+i*6;
        art.box(s*18,-1,z,3.4,5,4.8,i%3?stone:granite);
        rock(s*(20+Math.sin(i*2)*2),z,4+i%3*1.3);
      }
      for(let i=0;i<5;i++) {
        art.cylinder(s*7,1.1-i*.25,11+i*3,.55,.75,3.1,stone);
        if(i<4) art.box(s*7,2.3-i*.25,12.5+i*3,.65,.5,3.4,stone);
      }
    }
    for(let i=0;i<6;i++) rock((i-2.5)*7,-29,4+i%2*2);
    for(let level=0;level<3;level++) {
      const w=27-level*7,y=level*6+1;
      art.box(0,y,-7,w,4,w*.65,cinnabar);
      for(const s of [-1,1]) art.box(s*(w*.5-.7),y,-7,1.2,5,w*.7,gold);
      const roof=art.mesh(new THREE.ConeGeometry(w*.84,5,4),jade,0,y+4,-7); roof.rotation.y=Math.PI/4;
      for(const s of [-1,1]) line([[s*w*.65,y+3,-7],[s*w*.5,y+2,-7],[0,y+5,-7]],jade,.6);
    }
    pillars(0,20,18,9,cinnabar); lantern(-12,5,20); lantern(12,5,20); ring(36,.5,.2,aqua);
  } else if(id==='el-dorado') {
    // The coast station is an expedition tender, not a false city at sea.
    wreck(-16,0); pillars(15,-5,12,9,gold);
    for(let i=0;i<5;i++) art.box(15,1+i*1.3,-5,19-i*3,1.3,15-i*2,stone);
    for(let i=0;i<7;i++) { const x=30+i*3,z=-20+i*6; rock(x,z,4);
      line([[x,0,z],[x+2,9,z],[x+4,16,z]],wood,.35);
      for(let a=0;a<6;a++) { const ang=a*Math.PI/3; line([[x+4,16,z],[x+4+Math.sin(ang)*4,17,z+Math.cos(ang)*4],[x+4+Math.sin(ang)*7,14,z+Math.cos(ang)*7]],green,.5); }
    }
  } else if(id==='davy-jones') {
    const iron=art.material('plaster',0x3b665f); pillars(0,0,20,19,iron);
    for(let i=0;i<7;i++) art.cylinder((i-3)*2.5,7,0,.16,.16,15,gold);
    for(let i=0;i<12;i++) ball(Math.sin(i)*15,1,Math.cos(i)*13,1.5,.8,1,gold);
    ring(30,1,.2,aqua); for(const s of [-1,1]) lantern(s*13,5,0);
  } else if(['plate-fleet','mary-celeste','bermuda-triangle','flying-dutchman'].includes(id)) {
    wreck(-19,-7,-.5,id==='mary-celeste'); wreck(23,-20,.8,id==='mary-celeste');
    if(id==='plate-fleet') { for(let i=0;i<10;i++) art.box(i*2-10,.2,7,1.6,.8,1,gold); lantern(-12,3,12); }
    if(id==='bermuda-triangle') { for(let i=0;i<3;i++) { const a=i*Math.PI*2/3; pillars(Math.sin(a)*40,Math.cos(a)*40,8,22,dark); lantern(Math.sin(a)*40,24,Math.cos(a)*40,aqua); } }
    if(id==='flying-dutchman') { for(let i=0;i<4;i++) lantern(i*10-15,4,15); }
  } else if(id==='dragons-wales'||id==='roc') {
    rock(0,-25,30); rock(19,-20,17); rock(-17,-20,20);
    const mat=id==='roc'?bone:red;
    for(let i=0;i<18;i++) { const a=i*2.399; line([[Math.sin(a)*12,29,-18+Math.cos(a)*10],[Math.sin(a+.5)*9,31,-18+Math.cos(a+.5)*8]],wood,.32); }
    for(let i=0;i<5;i++) ball(i*2-4,30,-18,1.1,1.8,1.1,mat);
    if(id==='dragons-wales') { pillars(0,0,13,11); for(let i=0;i<8;i++) ball(Math.sin(i)*6,1,Math.cos(i)*6,1.2,.6,1,gold); }
  } else if(id==='kraken-deep'||id==='leviathan') {
    wreck(-16,-4); for(let i=0;i<4;i++) { const x=i*9-12; rock(x,-25,10+i*2); }
    ring(28,1,.3); ring(36,.7,.2);
    if(id==='leviathan') for(let i=0;i<9;i++) {
      const x=(i-4)*7; line([[x-2,0,-16],[x,12,-16],[x+2,0,-16]],bone,.7);
    }
  } else if(id==='white-whale') {
    // Scars of the hunt remain when the living whale is sounding.
    wreck(-23,-12); for(let i=0;i<3;i++) { const x=18+i*8; art.cylinder(x,1,8,1,1.3,3,wood); line([[x,2,8],[x+3,5,8],[x+7,2,8]],bone,.2); }
    spray(25,-20,16);
  } else if(id==='cape-horn') {
    rock(-24,-15,32); rock(10,-27,46); rock(34,-10,22); wreck(-30,15,-.7);
    for(let i=0;i<5;i++) spray(i*14-28,-2,7+i%2*4);
    pillars(10,-27,10,43); lantern(10,46,-27,red);
  } else throw new Error(`Missing legend scenery: ${id}`);
  // Match the voyage's Phong light rig (the port's separate scene uses PBR).
  // Standard metals without an environment map went almost black out at sea.
  const converted=new Map();
  root.traverse(o=>{
    const m=o.material; if(!m?.isMeshStandardMaterial) return;
    if(!converted.has(m)) converted.set(m,new THREE.MeshPhongMaterial({color:m.color,
      map:m.map,bumpMap:m.bumpMap,bumpScale:m.bumpScale,shininess:m.metalness>.5?70:16}));
    o.material=converted.get(m);
  });
  batchPort(stonework);
  for(const {kind,object} of moving) if(kind==='spray'||kind==='breathe') {
    const position=object.position.clone(); object.position.set(0,0,0);
    batchPort(object); object.position.copy(position);
  }
  // Include unused palette entries too: changing a site must release their textures.
  return {root,moving,resources:[stone,dark,gold,bone,wood,green,granite,aqua,foam,red]};
}
