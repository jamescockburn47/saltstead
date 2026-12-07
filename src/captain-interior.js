// A working cabin and hold, built only for the player's declared below-deck hulls.
import * as THREE from 'three';
import { captainLayout } from './captain-layout.js';
import { frameFor } from './shipframe.js';
import { interiorPalette, box, cylinder, barrel, lantern, chartPaper, plaque } from './interior-craft.js';
export function buildVoyageChest(spec){
  const {s,frame:F}=captainLayout(spec,false),g=new THREE.Group(),P=interiorPalette();g.name='voyage-chest';
  const x=.72*s,z=-2.2*s,y=F.y;
  box(g,P.oak,x,y+.34,z,.78,.68,.56);box(g,P.dark,x,y+.7,z,.85,.08,.62);
  for(const a of [-1,1])box(g,P.brass,x+a*.27,y+.35,z+.285,.045,.62,.02);
  box(g,P.brass,x,y+.46,z+.31,.08,.12,.04);chartPaper(g,P,x,y+.75,z,.54,.36);
  return g;
}
export function buildCaptainInterior(def) {
  const layout=captainLayout(def.spec),{s,frame:H}=layout,D=frameFor(def.spec).deck;
  const g=new THREE.Group();g.name='captain-interior';g.userData.layout=layout;
  const P=interiorPalette(),floor=H.y,height=D.y-floor-.1*s,w=H.maxX*2,l=H.maxZ-H.minZ;
  const mid=(H.minZ+H.maxZ)/2;
  box(g,P.floor,0,floor-.08,mid,w+.5,.16,l+.5);
  box(g,P.dark,0,D.y-.08,mid,w+.5,.12,l+.5);
  for(const side of [-1,1]){
    box(g,P.oak,side*(w/2+.07),floor+height/2,mid,.2,height+.2,l+.4);
    box(g,P.teal,side*(w/2-.045),floor+.58*s,mid,.045,.2*s,l);
    box(g,P.brass,side*(w/2-.072),floor+.72*s,mid,.025,.035,l);
  }
  for(const z of [H.minZ-.08,H.maxZ+.08])box(g,P.oak,0,floor+height/2,z,w+.3,height+.2,.2);
  const ribs=Math.ceil(l/(1.2*s));
  for(let i=0;i<=ribs;i++){
    const z=H.minZ+l*i/ribs;
    for(const side of [-1,1])box(g,P.dark,side*(w/2-.04),floor+height/2,z,.11,height,.12);
    box(g,P.dark,0,D.y-.19, z,w,.18,.13);
  }
  // Cabin bulkhead: a real open central doorway, brass-lined painted panels.
  for(const side of [-1,1]){
    box(g,P.teal,side*.7*s,floor+height/2,-1.8*s,.8*s,height,.1*s);
    box(g,P.brass,side*.3*s,floor+height/2,-1.72*s,.035,height,.028);
    for(let j=0;j<3;j++)box(g,P.oak,side*.7*s,floor+(.23+.32*j)*s,-1.735*s,.68*s,.035,.03);
  }
  box(g,P.teal,0,D.y-.28*s,-1.8*s,.6*s,.38*s,.12*s);
  plaque(g,P,'CAPTAIN',0,D.y-.29*s,-1.7*s,.61*s);
  // Desk and real world chart; instruments rest on the tabletop.
  const tx=-.42*s,tz=-2.95*s,top=floor+.82;
  box(g,P.oak,tx,top,tz,.78*s,.09,.64*s);
  for(const a of [-1,1])for(const b of [-1,1])box(g,P.dark,tx+a*.31*s,floor+.39,tz+b*.24*s,.075,.78,.075);
  chartPaper(g,P,tx,top+.052,tz,.65*s,.49*s);
  const compass=cylinder(g,P.brass,tx+.22*s,top+.09,tz-.14*s,.095,.045,24);
  cylinder(g,P.paper,compass.position.x,top+.116,compass.position.z,.077,.012,24);
  box(g,P.ink,compass.position.x,top+.127,compass.position.z,.018,.01,.13);
  lantern(g,P,tx-.3*s,top+.27,tz-.22*s,.72);
  // Berth, pillow and folded blanket, scaled in length but human-height.
  box(g,P.dark,.77*s,floor+.24,-3.13*s,.5*s,.48,1.25*s);
  box(g,P.linen,.77*s,floor+.51,-3.13*s,.47*s,.13,1.2*s);
  box(g,P.teal,.77*s,floor+.59,-2.93*s,.48*s,.06,.73*s);
  box(g,P.paper,.77*s,floor+.62,-3.56*s,.37*s,.12,.24*s);
  // A bookshelf across the stern, with bound volumes and charts.
  box(g,P.dark,-.56*s,floor+1.43,H.minZ+.17,.9*s,.08,.3);
  for(let i=0;i<8;i++){
    const x=-.96*s+i*.11*s,h=.22+(i%3)*.07;
    const book=box(g,[P.teal,P.red,P.oak][i%3],x,floor+1.48+h/2,H.minZ+.17,.075*s,h,.2);
    book.rotation.z=(i===6?.12:0);box(g,P.brass,x,floor+1.51,H.minZ+.28,.06*s,.016,.014);
  }
  // Stern panels evoke glazed cabin lights without pretending the current shell has windows.
  for(let i=-1;i<=1;i++){
    const x=i*.55*s;box(g,P.brass,x,floor+height*.78,H.minZ+.13,.43*s,.5*s,.04);
    box(g,P.glass,x,floor+height*.78,H.minZ+.16,.37*s,.44*s,.03);
    box(g,P.dark,x,floor+height*.78,H.minZ+.19,.025,.44*s,.02);
    box(g,P.dark,x,floor+height*.78,H.minZ+.19,.37*s,.025,.02);
  }
  // Carpenter's work bench: timber, mallet, oakum and saw.
  box(g,P.oak,-.86*s,floor+.8,.7*s,.42*s,.1,1.3*s);
  for(const z of [.18,1.2])box(g,P.dark,-.86*s,floor+.39,z*s,.34*s,.78,.1);
  for(let i=0;i<3;i++)box(g,P.floor,-.87*s,floor+.88+i*.035,.7*s,.21*s,.035,.72*s);
  const saw=box(g,P.ink,-.85*s,floor+.995,.5*s,.04,.11,.42*s);saw.rotation.z=.35;
  box(g,P.dark,-.79*s,floor+.9,1.1*s,.14,.14,.1);
  plaque(g,P,'CARPENTER',-.76*s,floor+1.38,1.37*s,.64*s);
  // Mess table, mugs, galley pot and hanging canvas berths.
  box(g,P.oak,.83*s,floor+.74,.2*s,.42*s,.08,1.2*s);
  for(const z of [-.25,.6])box(g,P.dark,.83*s,floor+.35,z*s,.3*s,.7,.09);
  for(let i=0;i<3;i++)cylinder(g,P.paper,.79*s,floor+.84,(-.15+i*.29)*s,.05,.12,8);
  const pot=cylinder(g,P.ink,.84*s,floor+.88,.53*s,.14,.23,12);
  cylinder(g,P.brass,pot.position.x,floor+1.01,pot.position.z,.15,.025,12);
  for(let i=0;i<(def.guns>=4?3:2);i++){
    const z=(-.32+i*.45)*s;
    const cloth=box(g,P.linen,.79*s,floor+1.55,z,.46*s,.045,.27*s);cloth.rotation.z=-.16;
    for(const side of [-1,1])box(g,P.dark,.79*s+side*.2*s,floor+1.7,z,.02,.32,.02);
  }
  // Stores indicate actual stock bands through their visible groups.
  const stocks={food:[],water:[],repair:[]};
  for(const side of [-1,1])for(let i=0;i<3;i++){
    const x=side*.83*s,z=(1.65+i*.22)*s;
    const b=barrel(g,P,x,floor,z,.2*s,.55*s);stocks[side>0?'water':'food'].push(b);
  }
  for(let i=0;i<4;i++)stocks.repair.push(box(g,P.floor,-.82*s,floor+.65+i*.04,1.95*s,.32*s,.04,.58*s));
  plaque(g,P,'STORES',0,floor+1.45,H.maxZ-.04,.8*s);
  // Ladder and its deck grating use the same hatch as the walking frame.
  const hz=H.hatch.z;
  for(const side of [-1,1])box(g,P.oak,side*.34*s,floor+height/2,hz+.4*s,.07,height,.09);
  for(let y=.25;y<height;y+=.29)box(g,P.floor,0,floor+y,hz+.4*s,.74*s,.07,.15);
  for(const [x,z,ww,dd] of [[0,hz-.65*s,1.3*s,.1*s],[0,hz+.65*s,1.3*s,.1*s],[-.65*s,hz,.1*s,1.3*s],[.65*s,hz,.1*s,1.3*s]])
    box(g,P.oak,x,D.y+.09,z,ww,.18,dd);
  for(let i=-4;i<=4;i++)box(g,P.dark,i*.13*s,D.y+.03,hz,.06*s,.05,1.16*s);
  for(const z of [hz,1.25*s,-2.1*s])lantern(g,P,-.35*s,D.y-.4,z,.85);
  g.userData.setStocks=ratios=>{for(const key of Object.keys(stocks))stocks[key].forEach((m,i)=>{m.visible=i<Math.ceil(Math.max(0,Math.min(1,ratios[key]??1))*stocks[key].length);});};
  return g;
}
