import { GOODS, priceAt } from './town.js';
import { voyageTrade, commissions, acceptPortVoyage } from './port-voyage.js';
import { PRIZE_CREW } from './fleet.js';
import { HAND_COST } from './port.js';
import { repairCost } from './combat.js';
import { nextHull } from './shipyard.js';
import { voyageServices } from './port-services.js';
import { crewRank } from './boarding-skill.js';
import { storyModifiers, storyHaven } from './story.js';
import { departureQuote, enduranceMinutes, DEPARTURE_SECONDS } from './victualling-ui.js';
import { starterCredit } from './starter.js';
import { createCombatPrompt } from './combat-prompts.js';
import { PORT_SERVICES, prizeServiceFor } from './port-policy.js';
import { portEventFor, effectivePriceAt, bulkTrade, bestTradeSpreads } from './port-economy.js';
import { tavernRoster } from './tavern-recruits.js';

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
    const controls = document.createElement('div'); controls.className = 'adventure-controls'; this.root.append(controls);
    controls.append(this.root.querySelector('.adventure-focus'));
    this.combat = createCombatPrompt(controls); this.combat.root.hidden = !controller.battle;
    controls.append(this.root.querySelector('.adventure-hint'));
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
      if (action === 'aim' && controller.battle) controller.aiming = !controller.aiming;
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
    const allowed = (kind, announce = false) => !g.v2?.service || g.v2.service(kind, announce);
    const prizeService = prizeServiceFor(g.faction);
    let copy = `${g.gold} doubloons · ${g.crew}/${g.hullDef.berths} crew`;
    if (service.id === 'tender') { c.leave(); return; }
    if (service.id === 'market') {
      const buyAllowed = allowed(PORT_SERVICES.buy), sellAllowed = allowed(PORT_SERVICES.sell);
      const daySeed = g.daySeed ? g.daySeed() : 0;
      const ev = portEventFor(town.id, daySeed);
      const spreads = bestTradeSpreads(g.portMemory || {}, town.id, daySeed, 2);
      const usedHold = Object.values(g.cargo).reduce((a, b) => a + b, 0);
      copy += ` · Hold ${usedHold}/24 crates. Export: ${town.export}.`;
      if (ev.kind !== 'quiet-tide') copy += ` · ${ev.title}: ${ev.summary}`;
      if (spreads.length) copy += ` · Tip: ${spreads[0].good} (${spreads[0].buyHere}g → ${spreads[0].sellThere}g in ${spreads[0].destName}).`;
      const activeComm = acceptPortVoyage(g.portVoyage).active;
      const activeOffer = activeComm ? commissions(activeComm.from).find(x => x.to === activeComm.to) : null;
      for (const good of GOODS) {
        const pr = effectivePriceAt(town.id, good, daySeed) || priceAt(town.id, good);
        const held = g.cargo[good] || 0;
        const minKeep = activeOffer && activeOffer.good === good ? activeOffer.quantity : 0;
        const sellable = Math.max(0, held - minKeep);
        const doBulk = async (buying, qty) => {
          const svc = buying ? PORT_SERVICES.buy : PORT_SERVICES.sell;
          if (!allowed(svc, true)) return;
          const res = bulkTrade(g.gold, g.cargo, town.id, good, buying, qty, daySeed, minKeep);
          if (res) { g.gold = res.gold; g.cargo = res.cargo; await g.persist(); }
          again();
        };
        actions.push({
          label: `Buy ${good} ×1 (${pr.buy}g) · ${held} aboard`,
          disabled: !buyAllowed || !bulkTrade(g.gold, g.cargo, town.id, good, true, 1, daySeed, minKeep),
          run: () => doBulk(true, 1),
        });
        actions.push({
          label: `Buy ${good} ×5 / Fill hold (${pr.buy}g ea)`,
          disabled: !buyAllowed || !bulkTrade(g.gold, g.cargo, town.id, good, true, 5, daySeed, minKeep),
          run: () => doBulk(true, 5),
        });
        if (sellable > 0) {
          actions.push({
            label: `Sell ${sellable} ${good}${minKeep ? ` (keeps ${minKeep} freight)` : ''} · +${sellable * pr.sell}g`,
            disabled: !sellAllowed,
            run: () => doBulk(false, sellable),
          });
        }
      }
    }
    if (service.id === 'tavern') {
      const endurance=enduranceMinutes(g.captaincy.report()),quote=departureQuote(g.captaincy);
      const after=enduranceMinutes(g.captaincy.report({crew:g.crew+1}));
      copy += ` · Food and water: ${endurance} active minutes${g.crew<g.hullDef.berths?`; ${after} after another recruit`:''}. A prize needs ${PRIZE_CREW} hands; ${PRIZE_CREW+1} keeps a helmsman aboard. Allow time to fight and return.`;
      actions.push({label:quote.total?`Victual for 20 active minutes · ${quote.total} gold`:'At least 20 active minutes of supplies aboard',
        disabled:!quote.total||!quote.canBuy||!g.v2.service('provisions',false),run:async()=>{
          if(!g.v2.service('provisions'))return;
          const result=g.captaincy.restock('next-leg',{seconds:DEPARTURE_SECONDS,reserveSeconds:0,repairTarget:0});
          g.say(result.message,7);await g.persist();again();
        }});
      copy += ` · ${crewRank(g.crewExperience)} crew. Experience is earned in boarding victories and legend proofs; new recruits begin green. · ${town.rumour}`;
      actions.push({ label: `Recruit a sailor · ${HAND_COST} gold`, disabled: !allowed(PORT_SERVICES.hire) || g.gold < HAND_COST || g.crew >= g.hullDef.berths,
        run: async () => { if (!allowed(PORT_SERVICES.hire, true)) return; g.hireHand(); await g.persist(); again(); } });
      actions.push({ label: 'Buy the watch supper · 12 gold · restore morale', disabled: !allowed(PORT_SERVICES.hire) || g.gold < 12 || g.morale >= 1,
        run: async () => { if (!allowed(PORT_SERVICES.hire, true)) return; if (g.gold >= 12) { g.gold -= 12; g.morale = Math.min(1, g.morale + 0.2); await g.persist(); } again(); } });
      const roster = tavernRoster(town.id, g.daySeed ? g.daySeed() : 0);
      for (const rec of roster) {
        const hired = g.hiredRecruitIds?.has(rec.id);
        actions.push({
          label: hired ? `${rec.name} (${rec.title}) — signed aboard` : `Sign ${rec.name} · ${rec.title} · ${rec.cost}g (${rec.blurb})`,
          disabled: hired || !allowed(PORT_SERVICES.hire) || g.gold < rec.cost || g.crew >= g.hullDef.berths,
          run: async () => { if (!allowed(PORT_SERVICES.hire, true)) return; g.hireNamedRecruit(rec); await g.persist(); again(); },
        });
      }
      actions.push({
        label: 'Buy an old salt a pint · listen for legend rumours (8 gold)',
        disabled: g.gold < 8,
        run: async () => {
          if (g.gold < 8) return;
          const tip = g.discoverMythRumour ? g.discoverMythRumour('tavern') : null;
          if (tip) { g.gold -= 8; await g.persist(); }
          this.show('Tavern Yarn', tip || 'Only old storms and tall tales tonight — your chart already holds what they know (no gold taken).', [{ label: 'Back', run: () => again() }]);
        },
      });
    }
    if (service.id === 'smuggler') {
      copy = 'A lantern glows in a narrow alley off the quay. Only captains who walk ashore find this door.';
      actions.push({
        label: 'Buy contraband myth chart lead · 45 gold (reveals a legend rumour on M)',
        disabled: g.gold < 45,
        run: async () => {
          if (g.gold < 45) return;
          const tip = g.discoverMythRumour ? g.discoverMythRumour('smuggler') : null;
          if (tip) { g.gold -= 45; await g.persist(); }
          this.show('Smuggler’s Sketch', tip || 'You already hold every chart mark the alley knows (no gold taken).', [{ label: 'Back to the alley', run: () => this.close() }]);
        },
      });
      actions.push({
        label: 'Quietly mend 25% rig & hull with black-market timber · 35 gold',
        disabled: g.gold < 35 || (g.hull.rig >= 0.99 && g.hull.hull >= 0.99),
        run: async () => {
          if (g.gold < 35) return;
          g.gold -= 35;
          g.hull.rig = Math.min(1, g.hull.rig + 0.25);
          g.hull.hull = Math.min(1, g.hull.hull + 0.25);
          await g.persist();
          again();
        },
      });
    }
    if (service.id === 'yard') {
      const evYard = portEventFor(town.id, g.daySeed ? g.daySeed() : 0);
      const bill = Math.ceil(repairCost(g.hull) * storyModifiers(g.story).repairCost * (evYard?.repairMult || 1)), next = nextHull(g.hullId);
      actions.push({ label: `Repair hull and rig · ${bill} gold`, disabled: !allowed(PORT_SERVICES.repair) || bill === 0 || g.gold < bill,
        run: async () => { if (!allowed(PORT_SERVICES.repair, true)) return; g.repairShip(); await g.persist(); again(); } });
      actions.push({ label: allowed(prizeService) ? 'Sell captured prize ships' : 'Sell captured prize ships · return to a friendly port',
        disabled: !allowed(prizeService) || !g.fleet.size(),
        run: async () => { if (!allowed(prizeService, true)) return; g.sellPrizes(); await g.persist(); again(); } });
      if (next) {
        const access = g.hullAccess(next.id);
        const credit = starterCredit(g.starter, g.hullId), price = Math.max(0, next.price - credit);
        actions.push({ label: access.allowed ? `Build ${next.name} · ${price} gold${credit ? ' · earned credit applied' : ''}` : `${next.name}: ${access.reason}`,
          disabled: !allowed(PORT_SERVICES.shipwright) || g.gold < price || !access.allowed,
          run: async () => { if (!allowed(PORT_SERVICES.shipwright, true)) return; g.buyShip(); document.getElementById('briefing').style.display = 'none'; await g.persist(); again(); } });
      }
    }
    if (service.id === 'inn') {
      copy = `Rest and save your voyage here, free of charge. Death returns your ship, crew, cargo and gold to this point. Current checkpoint: ${g.checkpointName}.`;
      actions.push({ label: 'Rest & save checkpoint', disabled: !allowed(PORT_SERVICES.shore), run: async () => {
        if (!allowed(PORT_SERVICES.shore, true)) return;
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
    const voyageAllowed = service.id === 'market' ? (allowed(PORT_SERVICES.buy) || allowed(PORT_SERVICES.sell))
      : service.id === 'notice' ? allowed(PORT_SERVICES.shore) : true;
    if (voyageAllowed) copy += voyageServices(this, service, actions);
    else copy += ' Service refused under the port’s terms.';
    actions.push({ label: 'Back to the street', run: () => this.close() });
    this.show(service.name, copy, actions);
  }
  dispose() { this.root.remove(); }
}
