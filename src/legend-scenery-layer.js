import { LEGENDS } from './legends.js';
import { legendSite } from './legend-sites.js';
import { buildLegendScenery } from './legend-scenery.js';
import { waveHeight } from './waves.js';

// Only the nearest landmark is resident. Dispose every resource on a change;
// repeated world travel does not retain twenty detailed scenery graphs.
export class LegendSceneryLayer {
  constructor(scene) { this.scene=scene; this.current=null; }
  update(t,x,z) {
    let nearest=null, distance=Infinity;
    for(const l of LEGENDS) {
      if(l.kind==='haven') continue;
      const p=legendSite(l.id), d=Math.hypot(p.x-x,p.z-z);
      if(d<distance && d<1100) { nearest=l; distance=d; }
    }
    if(nearest?.id!==this.current?.id) {
      this.dispose();
      if(nearest) {
        const kit=buildLegendScenery(nearest.id), anchor=legendSite(nearest.id);
        this.current={...kit,id:nearest.id,anchor};
        kit.root.position.set(anchor.x,0,anchor.z); this.scene.add(kit.root);
      }
    }
    if(!this.current) return;
    const {anchor,moving}=this.current;
    for(const {kind,object} of moving) {
      if(kind==='whirl') { object.rotation.y=t*.075; object.position.y=waveHeight(anchor.x,anchor.z,t)+.25; }
      if(kind==='breathe') object.position.y=Math.sin(t*.32)*1.4;
      if(kind==='spray') { object.scale.y=.8+Math.sin(t*1.4)*.2; object.rotation.y=t*.15; }
      if(kind==='mist') { object.rotation.y=t*.025; object.position.y=Math.sin(t*.3)*.4; }
    }
  }
  dispose() {
    if(!this.current) return;
    const geometries=new Set(),materials=new Set(this.current.resources),textures=new Set();
    this.current.root.traverse(o=>{
      if(o.geometry) geometries.add(o.geometry);
      if(o.material) for(const m of Array.isArray(o.material)?o.material:[o.material]) materials.add(m);
    });
    for(const m of materials) for(const key of ['map','bumpMap','normalMap']) if(m[key]) textures.add(m[key]);
    geometries.forEach(g=>g.dispose()); textures.forEach(t=>t.dispose()); materials.forEach(m=>m.dispose());
    this.scene.remove(this.current.root); this.current=null;
  }
}
