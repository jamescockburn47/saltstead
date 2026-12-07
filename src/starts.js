// V2 faction homes. A new career starts where its people and operations actually live.
import { createCareer } from './career.js';
import { servicePlace, policyFor } from './port-policy.js';
import { latLonToWorld, worldToLatLon, coastDistGame, M_PER_DEG } from './earth.js';
import { seaLeg } from './sea-clearance.js';
import { legendAt } from './legendfx.js';

const home = (id, faction, region, character, advantage, drawback, firstObjective, help) =>
  Object.freeze({ id, faction, region, character, advantage, drawback, firstObjective, help });

export const HOME_CHOICES = Object.freeze([
  home('port-royal', 'pirate', 'Jamaica · Caribbean', 'The broad market',
    'Open Caribbean water and nearby lanes make this the balanced raiding start.',
    'Rich traffic also brings patrols and rival captains.',
    'Take a working coastal prize afloat and bring her home.',
    'Orders mark assigned ships on the chart. No allied ship is summoned.'),
  home('nassau', 'pirate', 'Bahamas · Atlantic door', 'The shallow escape',
    'Banks and narrow water favour a quick sloop and coastal interception.',
    'Deep hulls must use the outer roads and lose those escape lines.',
    'Take a working coastal prize afloat and bring her home.',
    'Orders mark assigned ships on the chart. No allied ship is summoned.'),
  home('tortuga', 'pirate', 'Hispaniola · Windward Passage', 'The raiding compact',
    'The Windward Passage puts busy sea room close to your first operation.',
    'Contested water and prize crews stretch your muster.',
    'Capture a useful vessel for the compact and bring her home afloat.',
    'Orders mark assigned ships on the chart. No allied ship is summoned.'),
  home('sainte-marie', 'pirate', 'Madagascar · Indian Ocean', 'The long reach',
    'Indian Ocean prizes and distant expeditions begin on your doorstep.',
    'Longer gaps between dependable friends punish poor preparation.',
    'Take a working coastal prize afloat and bring her home.',
    'Orders mark assigned ships on the chart. No allied ship is summoned.'),
  home('spithead', 'navy', 'England · Channel Fleet', 'The fleet anchorage',
    'Dense protected traffic and nearby patrols make the clearest naval beginning.',
    'Your commission binds you to merchants you could otherwise plunder.',
    'Bring a threatened merchant through hostile contact and into harbour without a loss.',
    'Signals need a receiving ship. Support sails to you and may decline unsafe orders.'),
  home('boston', 'navy', 'New England · North Atlantic', 'The hard-water station',
    'Coastal trade and open Atlantic routes reward endurance and rescue work.',
    'Fog, cold water and long offshore legs can outrun nearby patrol cover.',
    'Bring a threatened merchant through hostile contact and into harbour without a loss.',
    'Harbour service is dependable; offshore assistance depends on a real responder.'),
  home('bombay', 'navy', 'India · Arabian Sea', 'The convoy station',
    'Teak yards and monsoon trade support substantial convoy operations.',
    'Seasonal routes carry you far beyond quick reinforcement.',
    'Bring a threatened merchant through hostile contact and into harbour without a loss.',
    'Arranged rendezvous help prepared cruises. No signal crosses land or distance.'),
  home('sydney', 'navy', 'New Holland · Pacific', 'The distant command',
    'A deep harbour and wide patrol ground suit an independent captain.',
    'Friendly stations are far apart and mistakes demand a long recovery passage.',
    'Bring a threatened merchant through hostile contact and into harbour without a loss.',
    'The station repairs and provisions you. Aid still requires an observed responder in signal range.'),
]);

export const START_PORTS = HOME_CHOICES;
export function homeChoices(faction) { return HOME_CHOICES.filter(choice => choice.faction === faction); }
export function acceptStartingPort(id) { return HOME_CHOICES.some(choice => choice.id === id) ? id : null; }
export function startPortInfo(id) {
  const choice = HOME_CHOICES.find(item => item.id === id), place = servicePlace(id);
  return choice && place ? { ...place, ...choice, pitch: choice.advantage } : null;
}

export function safeDeparture(x, z) {
  const ll = worldToLatLon(x, z);
  return seaLeg(x, z, x, z, 48) && coastDistGame(ll.lat, ll.lon) >= 48 && !legendAt(ll.lat, ll.lon);
}

const cache = new Map();
export function startingAnchorage(request, faction = 'pirate') {
  const side = faction === 'navy' ? 'navy' : 'pirate';
  const id = request || (side === 'navy' ? 'spithead' : 'port-royal');
  const choice = HOME_CHOICES.find(item => item.id === id && item.faction === side);
  if (!choice) throw new Error('Choose a home that serves your colours.');
  if (cache.has(id)) return { ...cache.get(id), career: createCareer(side, id) };
  const place = servicePlace(id), base = latLonToWorld(place.lat, place.lon);
  for (let radius = 0; radius <= 800; radius += 16) {
    const count = radius ? 64 : 1;
    for (let i = 0; i < count; i++) {
      const angle = i * Math.PI * 2 / count;
      const x = base.x + Math.sin(angle) * radius, z = base.z + Math.cos(angle) * radius;
      if (!safeDeparture(x, z)) continue;
      const ll = worldToLatLon(x, z);
      const portDist = Math.hypot((ll.lat - place.lat) * M_PER_DEG,
        (((ll.lon - place.lon + 540) % 360) - 180) * M_PER_DEG);
      if (portDist > 800 || policyFor(id)?.category !== (side === 'navy' ? 'naval' : 'pirate')) continue;
      for (let h = 0; h < 16; h++) {
        const yaw = h * Math.PI / 8, ex = x + Math.sin(yaw) * 100, ez = z + Math.cos(yaw) * 100;
        if (!seaLeg(x, z, ex, ez, 32) || !safeDeparture(ex, ez)) continue;
        const result = { id, homeId: id, name: place.name, ...ll, yaw };
        cache.set(id, result);
        return { ...result, career: createCareer(side, id) };
      }
    }
  }
  throw new Error(`No safe departure is available at ${place.name}.`);
}
