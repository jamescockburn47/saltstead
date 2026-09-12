import { TOWNS, GOODS, priceAt } from './town.js';
import { commissions, takeCommission, delivery, buyDressing, DRESSING_COST, DRESSING_LIMIT, portDestination } from './port-voyage.js';

// Additional shore actions share the controller's serialized, persistent UI actions.
export function voyageServices(ui, service, actions) {
  const c = ui.c, g = c.game, town = c.layout, s = g.portVoyage;
  const again = () => ui.service(service);
  if (service.id === 'market') {
    actions.push({ label: `Surgeon's dressing · ${DRESSING_COST} gold (${s.dressings}/${DRESSING_LIMIT} aboard)`,
      disabled: !buyDressing(s, g.gold), run: async () => {
        const result = buyDressing(g.portVoyage, g.gold); if (result) { Object.assign(g, result); await g.persist(); } again();
      } });
    return ' A dressing restores 40 health during boarding (H); carry up to three. Profits come from exporting: ' +
      GOODS.map(good => `${good} sells for ${Math.max(...Object.keys(TOWNS).map(id => priceAt(id, good).sell))} gold in an importing port`).join('; ') + '.';
  }
  if (service.id !== 'notice') return '';
  let text = `${s.completed} commissions delivered. One commission at a time. Collect payment at the destination's notice board after sailing at least 1,000 metres offshore. Buy six export crates here before signing freight; those crates are reserved aboard until delivery or cancellation. Dispatches need no deposit. `;
  if (s.active) {
    const a = s.active, offer = commissions(a.from).find(o => o.to === a.to);
    text += `Under contract: ${offer.title}. Pay: ${offer.reward} gold. Offshore passage: ${Math.floor(a.sailed)}/1,000 m. `;
    const result = delivery(s, g.cargo, town.id);
    actions.push({ label: `Deliver commission · ${offer.reward} gold`, disabled: !result, run: async () => {
      const pay = delivery(g.portVoyage, g.cargo, town.id);
      if (pay) {
        g.gold += pay.reward; g.cargo = pay.cargo; g.portVoyage = pay.portVoyage;
        g.logEvent(`Delivered ${offer.title}: ${pay.reward} gold.`); await g.persist();
      }
      again();
    } });
    const destination = portDestination(a.to);
    actions.push({ label: `Return aboard & lay course for ${TOWNS[a.to].name}`, disabled: g.crew < 1,
      run: () => { c.leave(); g.maps.onCourse(destination.lat, destination.lon); } });
    text += g.crew < 1 ? 'Recruit a sailor for the helmsman, or steer there yourself using the world chart (M). ' : 'The helmsman can plot your passage; weigh anchor and set sail aboard. ';
    actions.push({ label: 'Abandon commission · no payment', run: async () => { g.portVoyage.active = null; await g.persist(); again(); } });
  } else for (const offer of commissions(town.id)) {
    actions.push({ label: `${offer.title} · ${offer.reward} gold on arrival`,
      disabled: !takeCommission(g.portVoyage, town.id, offer.to, g.cargo), run: async () => {
      const state = takeCommission(g.portVoyage, town.id, offer.to, g.cargo);
      if (state) { g.portVoyage = state; await g.persist(); } again();
    } });
  }
  return text;
}
