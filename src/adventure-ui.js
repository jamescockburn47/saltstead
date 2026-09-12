import { GOODS, priceAt } from './town.js';
import { voyageTrade } from './port-voyage.js';
import { HAND_COST } from './port.js';
import { repairCost } from './combat.js';
import { nextHull } from './shipyard.js';
import { voyageServices } from './port-services.js';
import { crewRank } from './boarding-skill.js';
import { storyHullAccess, storyModifiers, storyHaven } from './story.js';
import { starterCredit } from './starter.js';

export class AdventureUI {
  constructor(controller) {
    this.c = controller;
    this.root = document.createElement('div'); this.root.id = 'adventure';
    this.root.innerHTML = `<div class="adventure-status"></div><div class="adventure-reticle">+</div><div class="adventure-focus" hidden></div>
      <div class="adventure-hint"></div><div class="adventure-panel" hidden></div>
      <div class="adventure-touch"><button data-key="KeyW">↑</button><button data-key="KeyA">←</button>
      <button data-key="KeyS">↓</button><button data-key="KeyD">→</button>
      <button data-key="ArrowLeft">Look ←</button><button data-key="ArrowRight">Look →</button>
      <button data-action="fire">Fire / slash</button><button data-action="aim">Aim</button>
      <button data-action="weapon">Weapon</button><button data-action="orders">Orders</button><button data-action="heal">Dressing</button><button data-action="use">Use</button></div>`;
    document.body.append(this.root);
    this.status = this.root.querySelector('.adventure-status');
    this.hint = this.root.querySelector('.adventure-hint');
    this.panel = this.root.querySelector('.adventure-panel');
    for (const button of this.root.querySelectorAll('[data-key]')) {
      button.onpointerdown = e => { e.preventDefault(); button.setPointerCapture(e.pointerId); controller.keys.add(button.dataset.key); };
      button.onpointerup = button.onpointercancel = () => controller.keys.delete(button.dataset.key);
    }
    for (const button of this.root.querySelectorAll('[data-action]')) button.onclick = () => {
      const action = button.dataset.action;
      if (action === 'fire') controller.fire();
      if (action === 'aim') controller.aiming = !controller.aiming;
      if (action === 'use') controller.use();
      if (action === 'heal') controller.heal();
      if (action === 'orders') controller.orders();
      if (action === 'weapon' && controller.battle) {
        const list = ['pistol', 'musket', 'sword'];
        controller.weapon(list[(list.indexOf(controller.battle.player.weapon) + 1) % 3]);
      }
    };
  }
  close() {
    if (this.c.battle && !this.c.ready) return;
    this.panel.hidden = true; this.c.keys.clear();
  }
  show(title, copy, actions) {
    this.panel.replaceChildren(); this.panel.hidden = false; this.c.keys.clear();
    const h = document.createElement('h2'); h.textContent = title;
    const p = document.createElement('p'); p.textContent = copy; this.panel.append(h, p);
    for (const action of actions) {
      const button = document.createElement('button'); button.textContent = action.label;
      button.disabled = !!action.disabled;
      button.onclick = async () => {
        if (this.busy) return;
        this.busy = true;
        button.disabled = true;
        try { await action.run(); }
        catch (error) { p.textContent = `Could not finish: ${error.message}`; button.disabled = false; }
        finally { this.busy = false; }
      };
      this.panel.append(button);
    }
  }
  service(service) {
    const c = this.c, g = c.game, town = c.layout, actions = [];
    const again = () => this.service(service);
    let copy = `${g.gold} doubloons · ${g.crew}/${g.hullDef.berths} crew`;
    if (service.id === 'tender') { c.leave(); return; }
    if (service.id === 'market') {
      copy += ` · Hold ${Object.values(g.cargo).reduce((a, b) => a + b, 0)}/24 crates. Export: ${town.export}.`;
      for (const good of GOODS) for (const buying of [true, false]) {
        const price = priceAt(town.id, good)[buying ? 'buy' : 'sell'];
        actions.push({ label: `${buying ? 'Buy' : 'Sell'} ${good} · ${price} gold (${g.cargo[good]} aboard)`,
          disabled: !voyageTrade(g.gold, g.cargo, town.id, good, buying, g.portVoyage), run: async () => {
            const result = voyageTrade(g.gold, g.cargo, town.id, good, buying, g.portVoyage);
            if (result) { Object.assign(g, result); await g.persist(); } again();
          } });
      }
    }
    if (service.id === 'tavern') {
      copy += ` · ${crewRank(g.crewExperience)} crew. Experience is earned in boarding victories and legend proofs; new recruits begin green. · ${town.rumour}`;
      actions.push({ label: `Recruit a sailor · ${HAND_COST} gold`, disabled: g.gold < HAND_COST || g.crew >= g.hullDef.berths,
        run: async () => { g.hireHand(); await g.persist(); again(); } });
      actions.push({ label: 'Buy the watch supper · 12 gold · restore morale', disabled: g.gold < 12 || g.morale >= 1,
        run: async () => { if (g.gold >= 12) { g.gold -= 12; g.morale = Math.min(1, g.morale + 0.2); await g.persist(); } again(); } });
    }
    if (service.id === 'yard') {
      const bill = Math.ceil(repairCost(g.hull) * storyModifiers(g.story).repairCost), next = nextHull(g.hullId);
      actions.push({ label: `Repair hull and rig · ${bill} gold`, disabled: bill === 0 || g.gold < bill,
        run: async () => { g.repairShip(); await g.persist(); again(); } });
      actions.push({ label: 'Sell captured prize ships', disabled: !g.fleet.size(), run: async () => { g.sellPrizes(); await g.persist(); again(); } });
      if (next) {
        const access = storyHullAccess(g.story, next.id, g.hullId);
        const credit = starterCredit(g.starter, g.hullId), price = Math.max(0, next.price - credit);
        actions.push({ label: access.allowed ? `Build ${next.name} · ${price} gold${credit ? ' · earned credit applied' : ''}` : `${next.name}: ${access.reason}`,
          disabled: g.gold < price || !access.allowed,
          run: async () => { g.buyShip(); document.getElementById('briefing').style.display = 'none'; await g.persist(); again(); } });
      }
    }
    if (service.id === 'inn') {
      copy = `Rest and save your voyage here, free of charge. Death returns your ship, crew, cargo and gold to this point. Current checkpoint: ${g.checkpointName}.`;
      actions.push({ label: 'Rest & save checkpoint', run: async () => {
        const old = g.checkpoint, oldName = g.checkpointName;
        g.checkpoint = g.snapshot(); g.checkpointName = `${town.name} · Harbour Inn`;
        try { await g.persist(); }
        catch (error) { g.checkpoint = old; g.checkpointName = oldName; throw error; }
        this.show('Voyage saved', `Checkpoint: ${g.checkpointName}. Death costs everything gained after this save.`,
          [{ label: 'Back to the street', run: () => this.close() }]);
      } });
    }
    if (service.id === 'notice') copy = '';
    if (['notice', 'tavern', 'yard'].includes(service.id) && g.storyTools) {
      const chapter = storyHaven(town.id, g.story);
      copy += chapter ? ` ${chapter.name}: ${chapter.proofs}/2 proofs. ${chapter.pitch}`
        : ' The shipwrights honour the Broken Atlas: two proofs restore a regional chapter. Three chapters open the final offering.';
      actions.push({ label: 'Return aboard & open the Broken Atlas journal · F2', run: () => { c.leave(); g.storyUI.show(); } });
    }
    copy += voyageServices(this, service, actions);
    actions.push({ label: 'Back to the street', run: () => this.close() });
    this.show(service.name, copy, actions);
  }
  dispose() { this.root.remove(); }
}
