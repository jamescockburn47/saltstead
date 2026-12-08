// The port panel — a DOM layer over the pure ledgers in port.js and
// shipyard.js (and the yard's repair bill in combat.js). Four transactions
// and the door out.

import { PRIZE_VALUE, HAND_COST, sellFleet, canHire, fenceRate } from './port.js';
import { repairCost } from './combat.js';
import { hullById, nextHull } from './shipyard.js';
import { storyHullAccess, storyModifiers, storyHaven } from './story.js';
import { starterCredit } from './starter.js';
import { portEventFor, bestTradeSpreads } from './port-economy.js';

export class PortUI {
  // onSell / onHire / onRepair / onShip are called with a vetted ledger; the
  // Game mutates state
  constructor(onSell, onHire, onRepair, onShip) {
    this.wrap = document.getElementById('port');
    this.title = this.wrap.querySelector('h2');
    this.pitch = this.wrap.querySelector('.pitch');
    this.status = this.wrap.querySelector('.status');
    this.eventEl = document.getElementById('portevent');
    this.btnSell = document.getElementById('portsell');
    this.btnHire = document.getElementById('porthire');
    this.btnRepair = document.getElementById('portrepair');
    this.btnShip = document.getElementById('portship');
    this.btnLeave = document.getElementById('portleave');
    this.open = false;
    this.btnSell.addEventListener('click', () => onSell());
    this.btnHire.addEventListener('click', () => onHire());
    this.btnRepair.addEventListener('click', () => onRepair());
    this.btnShip.addEventListener('click', () => onShip());
    this.btnLeave.addEventListener('click', () => this.hide());
  }

  show(haven) {
    this.open = true;
    this.title.textContent = haven.name.toUpperCase();
    this.pitch.textContent = haven.pitch;
    this.wrap.style.display = 'flex';
  }

  hide() {
    this.open = false;
    this.wrap.style.display = 'none';
  }

  // refresh button states + the ledger line from live game numbers.
  // hull: the player's combat.js damage state (rig/hull 0..1);
  // hullId: the rung of the shipwright's ladder they sail;
  // port: the haven/dockyard row (fence rate hangs off its kind).
  refresh(gold, crew, fleetSize, hull = { rig: 1, hull: 1 }, hullId = 'sloop', port = { kind: 'haven' }, story = null, starter = null, hullAccess = null, prizeAllowed = true, eco = null) {
    const berths = hullById(hullId).berths;
    const rate = fenceRate(port);
    const ev = port?.id ? portEventFor(port.id, eco?.daySeed || 0) : null;
    const sale = sellFleet(fleetSize, crew, berths, rate * (ev?.prizeMult || 1));
    this.btnSell.disabled = fleetSize === 0 || !prizeAllowed;
    this.btnSell.textContent = !prizeAllowed
      ? `Sell prizes \u2014 not settled at a neutral quay (return to a friendly port)`
      : fleetSize
        ? `Sell ${fleetSize} prize${fleetSize > 1 ? 's' : ''} \u2014 +${sale.gold} doubloons`
          + (rate < 1 ? ' (an honest port \u2014 half price, no questions answered)' : '')
        : rate < 1
          ? `Sell prizes \u2014 none astern (${Math.round(PRIZE_VALUE * rate)} each here; havens pay full)`
          : `Sell prizes \u2014 none astern (${PRIZE_VALUE} each)`;
    this.btnHire.disabled = !canHire(gold, crew, berths);
    this.btnHire.textContent = crew >= berths
      ? `Sign on a hand \u2014 no berths left (${crew}/${berths})`
      : `Sign on a hand \u2014 \u2212${HAND_COST} doubloons (${crew}/${berths} aboard)`;
    if (this.eventEl) {
      const spreads = eco?.portMemory && port?.id ? bestTradeSpreads(eco.portMemory, port.id, eco.daySeed || 0, 2) : [];
      const parts = [];
      if (ev && ev.kind !== 'quiet-tide') parts.push(`HARBOUR NEWS — ${ev.title}: ${ev.summary}`);
      if (spreads.length) {
        const s = spreads[0];
        parts.push(`Trade tip: ${s.good} (${s.buyHere}g here → ${s.sellThere}g in ${s.destName}, +${s.profit}g/crate)`);
      }
      this.eventEl.style.display = parts.length ? 'block' : 'none';
      this.eventEl.textContent = parts.join(' · ');
    }
    const bill = Math.ceil(repairCost(hull) * storyModifiers(story).repairCost * (ev?.repairMult || 1));
    this.btnRepair.disabled = bill <= 0 || gold < bill;
    this.btnRepair.textContent = bill <= 0
      ? 'Repairs \u2014 she\u2019s sound as a bell'
      : gold < bill
        ? `Repairs \u2014 the yard wants ${bill} doubloons (you\u2019re short)`
        : `Repair her \u2014 \u2212${bill} doubloons `
          + `(rig ${(hull.rig * 100).toFixed(0)}% \u00b7 hull ${(hull.hull * 100).toFixed(0)}%)`;
    const next = nextHull(hullId);
    const credit = starterCredit(starter, hullId);
    const price = next ? Math.max(0, next.price - credit) : 0;
    const access = next ? (hullAccess ? hullAccess(next.id) : storyHullAccess(story, next.id, hullId)) : null;
    this.btnShip.disabled = !next || gold < price || !access.allowed;
    this.btnShip.textContent = !next
      ? `The shipwright \u2014 no finer hull on the ladder than your ${hullById(hullId).name}`
      : !access.allowed ? `The shipwright — ${access.reason} Open the story journal (F2).`
      : gold < price
        ? `The shipwright \u2014 a ${next.name.toUpperCase()} runs ${price} doubloons${credit ? ` (${credit} earned credit applied)` : ''} (you\u2019re short)`
        : `Build a ${next.name.toUpperCase()} \u2014 ${price} doubloons ${credit ? `(${credit} earned credit applied) ` : ''}`
          + `(${next.guns} guns a side \u00b7 ${next.berths} berths \u00b7 faster, but she draws deep)`;
    this.status.textContent = `${gold} doubloons in the chest \u00b7 ${crew} ${crew === 1 ? 'hand' : 'hands'} aboard`
      + (fleetSize ? ` \u00b7 ${fleetSize} prize${fleetSize > 1 ? 's' : ''} astern` : '');
    const chapter = storyHaven(port.id, story);
    this.pitch.textContent = (port.pitch || '') + (chapter ? ` ${chapter.name}: ${chapter.proofs}/2 proofs. ${chapter.pitch} F2 opens the atlas journal.` : '');
  }
}
