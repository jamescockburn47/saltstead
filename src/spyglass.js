// Brass Spyglass scouting view: telephoto FOV zoom, circular brass vignette,
// gentle sea-sway, and live target identification card.

import * as THREE from 'three';
import { profileFor } from './traffic-profile.js';
import { cargoEstimateLabel, dramaLabel } from './sea-parley.js';
import { dxWrap } from './earth.js';
import './spyglass.css';

const FLAG_NAMES = {
  trader: 'Merchant Ensign',
  indiaman: 'Company Charter Flag',
  navy: 'Royal Navy Pennant',
  raider: 'Black Flag',
  derelict: 'No Colours (Adrift)',
};

export class SpyglassUI {
  constructor() {
    this.active = false;
    this.fov = 16;
    this.taggedId = null;
    this._proj = new THREE.Vector3();

    this.root = document.createElement('div');
    this.root.id = 'spyglass-overlay';
    this.root.hidden = true;
    this.root.innerHTML = `
      <div class="sg-vignette"></div>
      <div class="sg-ring">
        <div class="sg-cross-h"></div>
        <div class="sg-cross-v"></div>
      </div>
      <div class="sg-card" hidden>
        <div class="sg-title"></div>
        <div class="sg-flag"></div>
        <div class="sg-meta"></div>
        <div class="sg-cargo"></div>
        <div class="sg-drama"></div>
      </div>
      <div class="sg-foot">BRASS SPYGLASS · Tab or Esc to lower · Drag to scan the horizon</div>
    `;
    document.body.append(this.root);
    this.ring = this.root.querySelector('.sg-ring');
    this.card = this.root.querySelector('.sg-card');
    this.elTitle = this.root.querySelector('.sg-title');
    this.elFlag = this.root.querySelector('.sg-flag');
    this.elMeta = this.root.querySelector('.sg-meta');
    this.elCargo = this.root.querySelector('.sg-cargo');
    this.elDrama = this.root.querySelector('.sg-drama');
  }

  toggle(force) {
    const next = typeof force === 'boolean' ? force : !this.active;
    this.active = next;
    this.root.hidden = !next;
    document.body.classList.toggle('spyglass-on', next);
    if (!next) this.card.hidden = true;
    return this.active;
  }

  // Identify the vessel closest to the centre of the spyglass lens.
  update(t, camera, ship, merchantsLive, extraContact = null) {
    if (!this.active) return null;
    const swayX = Math.sin(t * 1.35) * 4.5;
    const swayY = Math.cos(t * 1.05) * 3.5;
    this.ring.style.transform = `translate(calc(-50% + ${swayX.toFixed(1)}px), calc(-50% + ${swayY.toFixed(1)}px))`;

    let best = null;
    let bestScore = 0.24; // NDC radius from crosshair center
    const inspect = (entry, isGhost = false) => {
      const m = isGhost ? entry : entry.m;
      const y = isGhost ? 5 : (entry.group?.position?.y ?? 0) + 5;
      this._proj.set(m.x, y, m.z).project(camera);
      if (this._proj.z > 1 || this._proj.z < -1) return;
      const ndc = Math.hypot(this._proj.x, this._proj.y);
      const dist = Math.hypot(dxWrap(ship.x, m.x), m.z - ship.z);
      if (ndc < bestScore && dist < 5200) {
        bestScore = ndc;
        best = { m, dist, isGhost };
      }
    };

    if (merchantsLive) {
      for (const e of merchantsLive.values()) {
        if (e.sinkT !== null) continue;
        inspect(e, false);
      }
    }
    if (extraContact) inspect(extraContact, true);

    if (!best) {
      this.card.hidden = true;
      return null;
    }

    this.card.hidden = false;
    if (best.isGhost) {
      this.taggedId = 'flying-dutchman';
      this.elTitle.textContent = 'THE FLYING DUTCHMAN';
      this.elFlag.textContent = 'Spectral Pennant · Cursed Vessel';
      this.elMeta.textContent = `Range ${Math.round(best.dist)} m · Ghostly Brig`;
      this.elCargo.textContent = 'Glowing green rigging · Cursed treasure hold';
      this.elDrama.textContent = 'Board her mid-tempest to claim her hoard';
      return best;
    }

    const { m, dist } = best;
    const prof = profileFor(m);
    this.taggedId = m.id;
    const rigPct = Math.round((m.condition?.rig ?? 1) * 100);
    const hullPct = Math.round((m.condition?.hull ?? 1) * 100);
    this.elTitle.textContent = `${prof.name.toUpperCase()} (${prof.hullKey})`;
    this.elFlag.textContent = FLAG_NAMES[m.type] || m.type;
    this.elMeta.textContent = `Range ${Math.round(dist)} m · ${prof.guns} guns/side · Hull ${hullPct}% · Rig ${rigPct}%`;
    this.elCargo.textContent = cargoEstimateLabel(m);
    const dLabel = dramaLabel(m);
    this.elDrama.textContent = dLabel || (m.routed ? 'Colours struck — ready to board' : '');
    return best;
  }
}
