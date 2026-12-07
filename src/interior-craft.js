import * as THREE from 'three';
import { woodPixels } from './woodgrain.js';
import { globalChartPixels } from './chart.js';
export function interiorPalette() {
  const mat=(color,extra={})=>new THREE.MeshPhongMaterial({color,shininess:12,fog:false,...extra});
  const timber=(base,seed)=>{
    const p=woodPixels({base,nPlanks:9,seed,vary:.065});
    const map=new THREE.DataTexture(p.data,p.w,p.h,THREE.RGBAFormat);
    map.colorSpace=THREE.SRGBColorSpace; map.needsUpdate=true;
    map.wrapS=map.wrapT=THREE.RepeatWrapping;map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearFilter;
    return mat(0xffffff,{map});
  };
  return {oak:timber([86,69,54],23),floor:timber([121,103,79],37),dark:mat(0x352b25),
    brass:mat(0xb89a50,{shininess:65}),linen:mat(0xcbbf97),teal:mat(0x203e3b),
    red:mat(0x723f31),ink:mat(0x242c2e),paper:mat(0xe6d2a5),glass:mat(0x86a5a9,{emissive:0x152932}),
    flame:new THREE.MeshBasicMaterial({color:0xffd69a})};
}
export function box(g,m,x,y,z,w,h,d) {
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);g.add(mesh);return mesh;
}
export function cylinder(g,m,x,y,z,r,h,n=10) {
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,n),m);mesh.position.set(x,y,z);g.add(mesh);return mesh;
}
export function barrel(g,P,x,y,z,r=.28,h=.68) {
  const b=new THREE.Group();b.position.set(x,y,z);g.add(b);
  const geo=new THREE.CylinderGeometry(r*.84,r*.84,h,12,4);
  const p=geo.attributes.position;
  for(let i=0;i<p.count;i++){const f=1+.16*Math.sin((p.getY(i)/h+.5)*Math.PI);p.setX(i,p.getX(i)*f);p.setZ(i,p.getZ(i)*f);}
  geo.computeVertexNormals();const body=new THREE.Mesh(geo,P.oak);body.position.y=h/2;b.add(body);
  for(const t of [.16,.82])cylinder(b,P.dark,0,h*t,0,r*.99,.045,12);
  box(b,P.brass,0,h+.01,0,.06,.018,.1);return b;
}
export function lantern(g,P,x,y,z,scale=1) {
  const l=new THREE.Group();l.position.set(x,y,z);l.scale.setScalar(scale);g.add(l);
  box(l,P.flame,0,0,0,.1,.2,.1);
  for(const a of [-1,1])for(const b of [-1,1])box(l,P.brass,a*.075,0,b*.075,.025,.28,.025);
  box(l,P.dark,0,-.15,0,.23,.035,.23);box(l,P.brass,0,.15,0,.2,.055,.2);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.08,.014,5,12),P.brass);ring.position.y=.25;l.add(ring);
  return l;
}
export function chartPaper(g,P,x,y,z,w,d) {
  const p=globalChartPixels();
  const map=new THREE.DataTexture(p.data||p.pixels,p.w,p.h,THREE.RGBAFormat);
  map.colorSpace=THREE.SRGBColorSpace;map.needsUpdate=true;map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearFilter;
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshPhongMaterial({map,side:THREE.DoubleSide}));
  mesh.rotation.x=-Math.PI/2;mesh.position.set(x,y,z);g.add(mesh);
  for(const a of [-1,1]){const roll=cylinder(g,P.paper,x+a*w/2,y+.025,z,.045,d,10);roll.rotation.x=Math.PI/2;}
  return mesh;
}
export function plaque(g,P,text,x,y,z,w=.9) {
  box(g,P.dark,x,y,z,w,.18,.045);
  if(typeof document==='undefined')return;
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;
  const c=canvas.getContext('2d');c.fillStyle='#d2bc80';c.font='bold 36px Georgia';c.textAlign='center';c.textBaseline='middle';c.fillText(text,256,48,485);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  const label=new THREE.Mesh(new THREE.PlaneGeometry(w*.94,.16),new THREE.MeshBasicMaterial({map,transparent:true}));
  label.position.set(x,y,z+.026);g.add(label);
}
