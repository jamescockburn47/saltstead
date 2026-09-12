import * as THREE from 'three';

function ellipsoid(parent,material,x,y,z,sx,sy,sz) {
  const o=new THREE.Mesh(new THREE.SphereGeometry(1,20,14),material);
  o.position.set(x,y,z); o.scale.set(sx,sy,sz); parent.add(o); return o;
}
// A curved feather with a narrow root, convex vane and a pointed, drooping tip.
function plume(parent,mat,root,tip,width) {
  const dx=tip[0]-root[0],dz=tip[2]-root[2],len=Math.hypot(dx,dz),vertices=[],indices=[];
  for(let i=0;i<=12;i++) {
    const u=i/12,w=Math.sin(Math.PI*u)**.7*width;
    for(const side of [-1,0,1]) vertices.push(root[0]+dx*u+side*w*dz/len,
      root[1]+(tip[1]-root[1])*u+Math.sin(Math.PI*u)*(.12-Math.abs(side)*.12),
      root[2]+dz*u-side*w*dx/len);
    if(i<12) for(let j=0;j<2;j++) { const a=i*3+j; indices.push(a,a+3,a+1,a+1,a+3,a+4); }
  }
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setIndex(indices); geo.computeVertexNormals(); parent.add(new THREE.Mesh(geo,mat));
}
function tendon(parent,mat,points,r=.13) {
  const c=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  parent.add(new THREE.Mesh(new THREE.TubeGeometry(c,14,r,7,false),mat));
}
export function buildRoc() {
  const group=new THREE.Group(), wings=[], neck=new THREE.Group(), tailSegs=[];
  const feather=new THREE.MeshPhongMaterial({color:0xcac0a6,shininess:12,side:THREE.DoubleSide});
  const dark=new THREE.MeshPhongMaterial({color:0x61533e,shininess:14,side:THREE.DoubleSide});
  const pale=new THREE.MeshPhongMaterial({color:0xe0d7c1,shininess:10,side:THREE.DoubleSide});
  const beak=new THREE.MeshPhongMaterial({color:0xc99543,shininess:24});
  const black=new THREE.MeshPhongMaterial({color:0x141719,shininess:65});
  ellipsoid(group,dark,0,0,0,1.3,1.5,3.3);
  ellipsoid(group,feather,0,-.3,1,1.2,1.3,2.1);
  group.add(neck); neck.position.set(0,.5,2.5);
  ellipsoid(neck,feather,0,.4,.4,.68,.8,1.25);
  ellipsoid(neck,pale,0,.75,1.3,.72,.68,.95);
  for(let i=0;i<14;i++) { const a=i*Math.PI/7;
    plume(neck,i%3?feather:dark,[Math.sin(a)*.6,.4+Math.cos(a)*.65,.4],
      [Math.sin(a)*.9,.1+Math.cos(a)*.9,-1.6],.28); }
  const hook=new THREE.Shape(); hook.moveTo(0,.35); hook.bezierCurveTo(.7,.6,1.4,.4,1.5,-.1);
  hook.bezierCurveTo(1.6,-.65,1.1,-.85,.95,-.9); hook.lineTo(1.1,-.35); hook.lineTo(0,-.2); hook.closePath();
  const hg=new THREE.ExtrudeGeometry(hook,{depth:.65,bevelEnabled:true,bevelSize:.08,bevelThickness:.08,bevelSegments:2,steps:1});
  hg.translate(0,0,-.325); hg.rotateY(-Math.PI/2);
  const bill=new THREE.Mesh(hg,beak); bill.position.set(0,.6,1.8); neck.add(bill);
  for(const side of [-1,1]) {
    ellipsoid(neck,beak,side*.64,.9,1.65,.13,.14,.18);
    ellipsoid(neck,black,side*.74,.91,1.71,.065,.1,.1);
    tendon(neck,dark,[[side*.5,1.13,1.2],[side*.74,1.08,1.7],[side*.65,1,2]],.13);
    const inner=new THREE.Group(),outer=new THREE.Group(); inner.position.set(side,1,1);
    outer.position.x=5; inner.add(outer); group.add(inner); if(side<0) inner.scale.x=-1;
    tendon(inner,dark,[[0,0,0],[2.5,.05,.8],[5,0,0]],.28);
    tendon(outer,dark,[[0,0,0],[2.5,.03,-.2],[5,-.1,-.8]],.18);
    for(let i=0;i<13;i++) {
      const x=i*.39;
      plume(inner,i%3?feather:dark,[x,0,.65],[x+.9,-.32,-3.8+Math.sin(i*.2)*.6],.48);
      plume(inner,i%2?pale:feather,[x,.14,.8],[x+.65,.04,-1.7],.42);
      plume(outer,i%3?dark:feather,[i*.3,-.04,-.1],[3+i*.43,-.5,-5.5+i*.28],.48);
      plume(outer,feather,[i*.3,.12,.05],[1+i*.35,-.06,-2.8],.4);
    }
    ellipsoid(group,dark,side*.7,-1.1,.2,.43,.75,.55);
    tendon(group,beak,[[side*.8,-1.4,.3],[side*.95,-2.1,1],[side*.95,-2.4,1.5]],.18);
    for(let i=0;i<3;i++) {
      const x=side*(.7+i*.23);
      tendon(group,beak,[[side*.95,-2.3,1.3],[x,-2.55,1.9],[x,-2.7,2.5]],.12);
      tendon(group,black,[[x,-2.7,2.5],[x,-2.9,2.7],[x,-3.1,2.4]],.09);
    }
    wings.push({inner,outer,side});
  }
  for(let i=0;i<9;i++) plume(group,i%2?dark:feather,[(i-4)*.15,0,-2.6],[(i-4)*.65,-.2,-7.3+Math.abs(i-4)*.2],.5);
  const fire=new THREE.Group(), fireLight=new THREE.PointLight(); group.add(fire);
  group.scale.setScalar(1.8);
  return {group,wings,neck,tailSegs,fire,fireLight};
}
export function buildLeviathanHead() {
  const g=new THREE.Group(), skin=new THREE.MeshPhongMaterial({color:0x385755,shininess:50});
  const bone=new THREE.MeshPhongMaterial({color:0xb6a88d,shininess:20});
  const eyes=new THREE.MeshBasicMaterial({color:0xffd989});
  ellipsoid(g,skin,0,1,-4,4,4.5,9); ellipsoid(g,skin,0,3,3,3.5,2.5,5);
  ellipsoid(g,bone,0,1,5,2.7,.5,4);
  for(const s of [-1,1]) {
    ellipsoid(g,eyes,s*3,4.5,5,.7,.5,.8);
    for(let i=0;i<7;i++) {
      const tooth=new THREE.Mesh(new THREE.ConeGeometry(.24,1.4,10),bone);
      tooth.position.set(s*2.2,2.4,1+i); tooth.rotation.z=Math.PI; g.add(tooth);
    }
    const horn=new THREE.Mesh(new THREE.ConeGeometry(.7,6,12),bone);
    horn.position.set(s*2.5,6,-1); horn.rotation.set(-.5,0,-s*.3); g.add(horn);
  }
  for(let i=0;i<9;i++) {
    const spine=new THREE.Mesh(new THREE.ConeGeometry(.65,2.7,8),bone);
    spine.position.set(0,5.6-i*.23,-i*1.4); g.add(spine);
  }
  return g;
}
