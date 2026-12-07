// Recruitment and victualling are one visible harbour decision, separate atomic
// transactions. The quote contains food/water only; yard repairs stay explicit.
import { PRIZE_CREW } from './fleet.js';
export const DEPARTURE_SECONDS = 1200;
export function departureQuote(captain) {
  return captain.quoteRestock('next-leg', { seconds: DEPARTURE_SECONDS, reserveSeconds: 0, repairTarget: 0 });
}
export function enduranceMinutes(report) {
  return Math.floor(Math.min(report.endurance.foodSeconds, report.endurance.waterSeconds) / 60);
}
export class VictuallingUI {
  constructor(game) {
    this.g = game;
    this.note = document.createElement('p'); this.note.className = 'victual-note';
    this.button = document.createElement('button'); this.button.id = 'portvictual';
    game.portui.btnHire.after(this.note, this.button);
    this.button.onclick = async () => {
      if (this.busy || !game.v2.service('provisions')) return;
      this.busy = true; this.button.disabled = true;
      try {
        const result = game.captaincy.restock('next-leg', { seconds: DEPARTURE_SECONDS, reserveSeconds: 0, repairTarget: 0 });
        game.say(result.message, 7); game.refreshPort(); await game.persist();
      } finally { this.busy = false; this.refresh(); }
    };
  }
  refresh() {
    const g = this.g, report = g.captaincy.report(), quote = departureQuote(g.captaincy);
    const now = enduranceMinutes(report);
    const next = g.crew < g.hullDef.berths ? enduranceMinutes(g.captaincy.report({ crew: g.crew + 1 })) : null;
    this.note.textContent = `Food and water: ${now} active minutes for everyone aboard${next !== null ? `; ${next} after signing another hand` : ''}. A prize needs ${PRIZE_CREW} hands; sail with ${PRIZE_CREW+1} to keep a helmsman. Allow time to fight and return.`;
    this.button.textContent = quote.total ? `Victual for 20 active minutes · ${quote.total} doubloons${quote.canBuy ? '' : ' · chest is short'}` : 'At least 20 active minutes of food and water aboard';
    this.button.disabled = this.busy || !quote.total || !quote.canBuy || !g.v2.service('provisions', false);
  }
}
