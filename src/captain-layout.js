// Ship-local working spaces. The same footprint drives furniture and walking.
import { holdFor, frameFor } from './shipframe.js';
export function captainLayout(spec, below = true) {
  const s = spec.length / 9, H = holdFor(spec), F = frameFor(spec);
  if (!below) return { s, frame: F.deck, obstacles: [], stations: [
    { id:'voyage', title:'Captain’s chart chest', x:.72*s, z:-2.2*s, radius:1.3, mode:'walk' },
  ] };
  const stations = [
    { id:'voyage', title:'The chart table', x:0, z:-2.35*s },
    { id:'research', title:'Books & captured papers', x:-.5*s, z:-3.45*s },
    { id:'crew', title:'The mess & hammocks', x:.48*s, z:.15*s },
    { id:'stores', title:'The quartermaster’s stores', x:.45*s, z:1.7*s },
    { id:'work', title:'The carpenter’s bench', x:-.45*s, z:.75*s },
  ].map(p=>({...p,radius:Math.max(1, .6*s),mode:'below'}));
  const obstacles = [
    {x:-.7*s,z:-1.8*s,w:.8*s,d:.12*s}, {x:.7*s,z:-1.8*s,w:.8*s,d:.12*s},
    {x:-.42*s,z:-2.95*s,w:.78*s,d:.64*s},
    {x:.77*s,z:-3.13*s,w:.5*s,d:1.25*s},
    {x:-.56*s,z:H.minZ+.17,w:.9*s,d:.32},
    {x:0,z:H.hatch.z+.4*s,w:.74*s,d:.18*s},
    {x:-.86*s,z:.7*s,w:.42*s,d:1.3*s},
    {x:.83*s,z:.2*s,w:.42*s,d:1.2*s},
    {x:.83*s,z:1.8*s,w:.42*s,d:.75*s},
    {x:-.82*s,z:1.95*s,w:.45*s,d:.65*s},
  ];
  return {s,frame:H,stations,obstacles};
}
export function nearestCaptainStation(layout, point, mode) {
  return layout.stations.filter(s=>s.mode===mode)
    .map(s=>({...s,distance:Math.hypot(s.x-point.x,s.z-point.z)}))
    .filter(s=>s.distance<=s.radius).sort((a,b)=>a.distance-b.distance)[0]||null;
}
export function walkInterior(layout, from, to, radius=.18) {
  const H=layout.frame;
  const clear = p => p.x>=H.minX+radius && p.x<=H.maxX-radius && p.z>=H.minZ+radius && p.z<=H.maxZ-radius
    && !layout.obstacles.some(o=>Math.abs(p.x-o.x)<o.w/2+radius && Math.abs(p.z-o.z)<o.d/2+radius);
  const steps=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.z-from.z)/.08));
  let p={...from};
  for(let i=0;i<steps;i++) {
    const x=p.x+(to.x-from.x)/steps,z=p.z+(to.z-from.z)/steps;
    if(clear({x,z})) p={x,z};
    else { if(clear({x,z:p.z}))p.x=x; if(clear({x:p.x,z}))p.z=z; }
  }
  return p;
}
