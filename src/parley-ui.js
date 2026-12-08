// Speaking-trumpet Hail & Parley UI controller + HUD buttons.

import { parleyOptions, cargoEstimateLabel, dramaLabel, HAIL_RANGE } from './sea-parley.js';
import { profileFor } from './traffic-profile.js';
import { dxWrap } from './earth.js';

export class ParleyUI {
  constructor(game) {
    this.g = game;
    this.open = false;
    this.target = null;

    this.spyBtn = document.createElement('button');
    this.spyBtn.id = 'spyglassbtn';
    this.spyBtn.type = 'button';
    this.spyBtn.textContent = 'Spyglass (Tab)';
    this.spyBtn.onclick = () => this.g.toggleSpyglass();
    document.body.append(this.spyBtn);

    this.hailBtn = document.createElement('button');
    this.hailBtn.id = 'hailbtn';
    this.hailBtn.type = 'button';
    this.hailBtn.onclick = () => this.openForNearest();
    document.body.append(this.hailBtn);

    this.modal = document.createElement('div');
    this.modal.id = 'parley-modal';
    this.modal.innerHTML = `<div class="parley-box"><h3></h3><p></p><div class="parley-actions"></div></div>`;
    this.modal.addEventListener('click', (e) => { if (e.target === this.modal) this.close(); });
    document.body.append(this.modal);

    this.titleEl = this.modal.querySelector('h3');
    this.copyEl = this.modal.querySelector('p');
    this.actionsEl = this.modal.querySelector('.parley-actions');
  }

  nearestHailable() {
    const g = this.g;
    if (!g.merchants?.live) return null;
    let best = null, bestD = HAIL_RANGE;
    for (const e of g.merchants.live.values()) {
      if (e.sinkT !== null || e.m.looted || e.m.type === 'derelict') continue;
      const d = Math.hypot(dxWrap(g.ship.x, e.m.x), e.m.z - g.ship.z);
      if (d < bestD) { bestD = d; best = { entry: e, m: e.m, dist: d }; }
    }
    return best;
  }

  _isBlocked() {
    const g = this.g;
    return !!(g.portui?.open || g.maps?.worldOpen || g.logui?.open || g.starchart?.open
      || g.crewChat?.open || g.mode === 'below' || g.adventure?.active || g.spyglass?.active);
  }

  update() {
    const g = this.g;
    const hide = this._isBlocked();
    const near = hide ? null : this.nearestHailable();
    this.target = near;
    if (!near) {
      this.hailBtn.style.display = 'none';
      return;
    }
    const opts = parleyOptions({
      guns: g.hullDef?.guns || 1, crew: g.crew, faction: g.faction,
      gold: g.gold, relics: g.relics || [],
    }, near.m);
    if (!opts.length) { this.hailBtn.style.display = 'none'; return; }
    const prof = profileFor(near.m);
    const tag = near.m.drama === 'distress' ? 'Aid Distressed ' : 'Hail ';
    this.hailBtn.textContent = `${tag}${prof.name} (${Math.round(near.dist)} m) · [4]`;
    this.hailBtn.style.display = 'block';
  }

  openForNearest() {
    if (this._isBlocked()) return;
    const near = this.nearestHailable();
    if (!near) { this.g.say('No ship within speaking-trumpet range to hail.', 4); return; }
    const g = this.g;
    const m = near.m;
    const prof = profileFor(m);
    const opts = parleyOptions({
      guns: g.hullDef?.guns || 1, crew: g.crew, faction: g.faction,
      gold: g.gold, relics: g.relics || [],
    }, m);
    if (!opts.length) { g.say(`${prof.name} refuses to answer your hail.`, 4); return; }

    this.open = true;
    this.modal.style.display = 'flex';
    this.titleEl.textContent = `HAILING ${prof.name.toUpperCase()}`;
    const dText = dramaLabel(m);
    this.copyEl.textContent = `${cargoEstimateLabel(m)}${dText ? ` · ${dText}` : ''} · Range ${Math.round(near.dist)} m.`;
    this.actionsEl.replaceChildren();

    for (const opt of opts) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = opt.label;
      btn.disabled = !!opt.disabled;
      btn.onclick = () => { this.execute(opt, near); this.close(); };
      this.actionsEl.append(btn);
    }
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = 'Lower speaking trumpet (Esc)';
    closeBtn.style.textAlign = 'center';
    closeBtn.onclick = () => this.close();
    this.actionsEl.append(closeBtn);
  }

  execute(opt, near) {
    const g = this.g;
    const m = near.m;
    if (opt.id === 'aid-distress') {
      m.aided = true;
      near.entry.dmg.hull = Math.min(1, near.entry.dmg.hull + 0.35);
      near.entry.dmg.rig = Math.min(1, near.entry.dmg.rig + 0.45);
      g.gold += opt.rewardGold;
      g.morale = Math.min(1, (g.morale ?? 0.7) + opt.moraleDelta);
      g.say(`Her master blesses your crew — +${opt.rewardGold} doubloons & morale lifted!`, 7);
      g.logEvent(`Aided a distressed merchant at sea (+${opt.rewardGold} doubloons)`);
      g.persist();
    } else if (opt.id === 'demand-surrender') {
      if (opt.succeeds) {
        m.routed = true;
        m.looted = true;
        g.merchants.looted.add(m.id);
        g.gold += opt.tribute;
        g.say(`She strikes her colours without a shot! +${opt.tribute} doubloons sent across in her boat.`, 7);
        g.logEvent(`Accepted bloodless surrender from ${profileFor(m).name} (+${opt.tribute} doubloons)`);
        g.persist();
      } else {
        m.speed = profileFor(m).sailing.panic;
        g.say('She crowds on sail and refuses to strike! Give chase or fire a shot across her bow.', 6);
      }
    } else if (opt.id === 'buy-supplies') {
      if (g.gold < opt.cost) return;
      const foodAvail = m.stocks ? Math.min(opt.food, m.stocks.food || 0) : opt.food;
      const waterAvail = m.stocks ? Math.min(opt.water, m.stocks.water || 0) : opt.water;
      if (foodAvail <= 0 && waterAvail <= 0) { g.say('Her casks are already bare — nothing left to spare.', 5); return; }
      g.gold -= opt.cost;
      if (m.stocks) { m.stocks.food = Math.max(0, (m.stocks.food || 0) - foodAvail); m.stocks.water = Math.max(0, (m.stocks.water || 0) - waterAvail); }
      if (g.captaincy?.receiveSupplies) {
        g.captaincy.receiveSupplies({ food: foodAvail, water: waterAvail }, `parley:${m.id}:${Math.round(g.t)}`);
      }
      g.say(`Fresh casks swung across the rail — +${foodAvail} food, +${waterAvail} water (−${opt.cost} gold).`, 6);
      g.persist();
    } else if (opt.id === 'swap-rumour') {
      m.rumourShared = true;
      const tip = g.discoverMythRumour ? g.discoverMythRumour('sea-hail') : null;
      g.say(tip || 'Her master shares fair-wind gossip: trade lanes run rich off the major havens.', 7);
    } else if (opt.id === 'navy-salute') {
      g.morale = Math.min(1, (g.morale ?? 0.7) + opt.moraleDelta);
      g.say('Ensigns dipped in salute — the King’s patrol wishes you fair winds (+morale).', 5);
    }
  }

  close() {
    this.open = false;
    this.modal.style.display = 'none';
  }
}
