// Living sea signposts: drifting ocean-current ribbons, wind-gust sheen,
// warm-water sargasso mats, and land-bearing seabird signposts.

import * as THREE from 'three';
import { waveHeight } from './waves.js';
import { currentAt } from './currents.js';
import { worldToLatLon, coastDistGame, isLand, wrapX } from './earth.js';
import { regionAt } from './ocean-regions.js';
import { unit2 } from './noise.js';

const RIBBON_N = 28;
const GUST_N = 14;
const WEED_N = 18;
const BIRD_N = 8;

function makeStreakGeo(len, width) {
  const g = new THREE.PlaneGeometry(width, len);
  g.rotateX(-Math.PI / 2);
  return g;
}

export class SeaSignsLayer {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);

    // Current-flow foam ribbons: oriented along currentAt(x, z) and drifting with it.
    this.ribbonMat = new THREE.MeshBasicMaterial({
      color: 0xd9f4f0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
    });
    const rGeo = makeStreakGeo(13, 0.55);
    this.ribbons = [];
    for (let i = 0; i < RIBBON_N; i++) {
      const m = new THREE.Mesh(rGeo, this.ribbonMat);
      m.visible = false;
      this.group.add(m);
      this.ribbons.push({
        mesh: m,
        ox: (unit2(i * 17.3, 3.1) - 0.5) * 190,
        oz: (unit2(i * 7.9, 29.4) - 0.5) * 190,
        phase: unit2(i * 11.1, 41.7),
      });
    }

    // Wind-gust sheen patches gliding downwind on the surface.
    this.gustMat = new THREE.MeshBasicMaterial({
      color: 0xaad4e6, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
    });
    const gGeo = makeStreakGeo(24, 5.2);
    this.gusts = [];
    for (let i = 0; i < GUST_N; i++) {
      const m = new THREE.Mesh(gGeo, this.gustMat);
      m.visible = false;
      this.group.add(m);
      this.gusts.push({
        mesh: m,
        ox: (unit2(i * 23.1, 13.7) - 0.5) * 240,
        oz: (unit2(i * 31.7, 5.9) - 0.5) * 240,
        phase: unit2(i * 5.3, 61.2),
      });
    }

    // Sargasso / golden kelp mats in Caribbean / warm Atlantic currents.
    this.weedMat = new THREE.MeshPhongMaterial({
      color: 0x6e6828, emissive: 0x161406, transparent: true, opacity: 0,
      depthWrite: false, side: THREE.DoubleSide, shininess: 8,
    });
    const wGeo = new THREE.CircleGeometry(1.7, 7);
    wGeo.rotateX(-Math.PI / 2);
    this.weeds = [];
    for (let i = 0; i < WEED_N; i++) {
      const m = new THREE.Mesh(wGeo, this.weedMat);
      m.scale.set(0.7 + unit2(i, 9.1) * 1.4, 1, 0.5 + unit2(i, 19.3) * 0.9);
      m.visible = false;
      this.group.add(m);
      this.weeds.push({
        mesh: m,
        ox: (unit2(i * 41.9, 17.3) - 0.5) * 180,
        oz: (unit2(i * 19.1, 53.7) - 0.5) * 180,
        rot: unit2(i * 3.7, 11.9) * Math.PI * 2,
      });
    }

    // Land-heading seabirds: bank gently toward nearest land when 600–6500 m offshore.
    const birdMat = new THREE.MeshPhongMaterial({ color: 0xf4f2ea, flatShading: true, side: THREE.DoubleSide });
    this.birds = [];
    for (let i = 0; i < BIRD_N; i++) {
      const bg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.65, 5), birdMat);
      body.rotation.x = Math.PI / 2;
      const wL = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.22), birdMat);
      wL.position.x = -0.42; wL.rotation.x = -Math.PI / 2;
      const wR = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.22), birdMat);
      wR.position.x = 0.42; wR.rotation.x = -Math.PI / 2;
      bg.add(body, wL, wR);
      bg.visible = false;
      this.group.add(bg);
      this.birds.push({
        group: bg, wL, wR,
        ang: unit2(i * 13.7, 2.3) * Math.PI * 2,
        r: 22 + unit2(i * 7.1, 18.9) * 38,
        alt: 9 + unit2(i * 5.9, 31.1) * 11,
        ph: i * 1.1,
      });
    }
    this._landSampleT = -10;
    this._landYaw = null;
  }

  _estimateLandBearing(sx, sz) {
    let bestD = Infinity, bestYaw = null;
    for (let k = 0; k < 8; k++) {
      const yaw = (k / 8) * Math.PI * 2;
      const px = wrapX(sx + Math.sin(yaw) * 450), pz = sz + Math.cos(yaw) * 450;
      const ll = worldToLatLon(px, pz);
      const d = isLand(ll.lat, ll.lon) ? 0 : coastDistGame(ll.lat, ll.lon);
      if (d < bestD) { bestD = d; bestYaw = yaw; }
    }
    return bestYaw;
  }

  update(t, sx, sz, windFrom, windSpeed, coastDist, gloom = 0, nightness = 0) {
    const cur = currentAt(sx, sz);
    const curSpeed = Math.hypot(cur.vx, cur.vz);
    const showCur = curSpeed > 0.22;
    this.ribbonMat.opacity = showCur ? Math.min(0.28, (curSpeed - 0.15) * 0.14) * (1 - nightness * 0.6) : 0;
    const curYaw = showCur ? Math.atan2(cur.vx, cur.vz) : 0;
    const span = 190;
    for (const r of this.ribbons) {
      r.mesh.visible = showCur;
      if (!showCur) continue;
      const drift = (t * curSpeed * 4.5 + r.phase * span) % span - span / 2;
      const rx = sx + ((r.ox + Math.sin(curYaw) * drift + span * 1.5) % span) - span / 2;
      const rz = sz + ((r.oz + Math.cos(curYaw) * drift + span * 1.5) % span) - span / 2;
      r.mesh.position.set(rx, waveHeight(rx, rz, t) + 0.08, rz);
      r.mesh.rotation.y = curYaw;
    }

    const showGust = windSpeed > 3.5;
    const windTo = windFrom + Math.PI;
    this.gustMat.opacity = showGust ? Math.min(0.14, (windSpeed - 3.5) * 0.015) * (1 - nightness * 0.65) : 0;
    const gSpan = 240;
    for (const g of this.gusts) {
      g.mesh.visible = showGust;
      if (!showGust) continue;
      const drift = (t * windSpeed * 2.2 + g.phase * gSpan) % gSpan - gSpan / 2;
      const gx = sx + ((g.ox + Math.sin(windTo) * drift + gSpan * 1.5) % gSpan) - gSpan / 2;
      const gz = sz + ((g.oz + Math.cos(windTo) * drift + gSpan * 1.5) % gSpan) - gSpan / 2;
      g.mesh.position.set(gx, waveHeight(gx, gz, t) + 0.06, gz);
      g.mesh.rotation.y = windTo;
    }

    const ll = worldToLatLon(sx, sz);
    const reg = regionAt(ll.lat, ll.lon);
    const showWeed = reg.sargasso > 0.25 && coastDist > 120;
    this.weedMat.opacity = showWeed ? Math.min(0.55, reg.sargasso * 0.65) * (1 - nightness * 0.5) : 0;
    for (const w of this.weeds) {
      w.mesh.visible = showWeed;
      if (!showWeed) continue;
      const wx = sx + w.ox, wz = sz + w.oz;
      w.mesh.position.set(wx, waveHeight(wx, wz, t) + 0.05, wz);
      w.mesh.rotation.y = w.rot + t * 0.03;
    }

    const showBirds = coastDist > 500 && coastDist < 6500 && gloom < 0.7 && nightness < 0.65;
    if (showBirds && t - this._landSampleT > 2.5) {
      this._landSampleT = t;
      this._landYaw = this._estimateLandBearing(sx, sz);
    }
    for (const b of this.birds) {
      b.group.visible = showBirds && this._landYaw !== null;
      if (!b.group.visible) continue;
      const orbit = b.ang + t * 0.22;
      const bx = sx + Math.sin(orbit) * b.r + Math.sin(this._landYaw) * 18;
      const bz = sz + Math.cos(orbit) * b.r + Math.cos(this._landYaw) * 18;
      const flap = Math.sin(t * 7.5 + b.ph) * 0.48;
      b.group.position.set(bx, b.alt + Math.sin(t * 1.3 + b.ph) * 1.4, bz);
      // Bank toward land along gentle arcs so observant navigators can read direction.
      b.group.rotation.y = this._landYaw + Math.sin(t * 0.4 + b.ph) * 0.35;
      b.wL.rotation.z = flap;
      b.wR.rotation.z = -flap;
    }
  }
}
