// Multi-kilometre mythological omens & atmospheric dread starting 3.5 km out.
// Pure: no THREE or DOM.

import { LEGENDS } from './legends.js';
import { ZONE_R, ZONE_C } from './legendfx.js';
import { M_PER_DEG } from './earth.js';

export const OMEN_REACH = 3500; // game metres outside a legend's rim

const OMEN_PROFILES = Object.freeze({
  'flying-dutchman': {
    skyTint: [0.35, 0.85, 0.62],
    fogPull: 0.35,
    bioBoost: 0.8,
    whisper: 'A cold emerald haze settles on the shrouds — the crew whisper of the Flying Dutchman.',
  },
  'kraken-deep': {
    skyTint: [0.46, 0.42, 0.58],
    fogPull: 0.32,
    bioBoost: 0.2,
    whisper: 'The seabirds have fled the horizon — something vast stirs beneath the Norwegian deep.',
  },
  leviathan: {
    skyTint: [0.72, 0.48, 0.36],
    fogPull: 0.28,
    bioBoost: 0.4,
    whisper: 'Warm sulphurous mist rises off the Red Sea swell — Leviathan’s water lies ahead.',
  },
  'bermuda-triangle': {
    skyTint: [0.58, 0.68, 0.72],
    fogPull: 0.42,
    bioBoost: 0.35,
    whisper: 'The compass card trembles on its pin — we are nearing the Bermuda Triangle.',
  },
  sirens: {
    skyTint: [0.85, 0.74, 0.92],
    fogPull: 0.18,
    bioBoost: 0.3,
    whisper: 'Faint singing drifts across the lee air — keep firm hands on the wheel near the Siren rocks!',
  },
  umibozu: {
    skyTint: [0.38, 0.45, 0.50],
    fogPull: 0.45,
    bioBoost: 0.15,
    whisper: 'The wind drops to a whisper and the sea turns glass-black — Umibōzu watches.',
  },
  ryugu: {
    skyTint: [0.48, 0.88, 0.82],
    fogPull: 0.14,
    bioBoost: 1.0,
    whisper: 'Pale jade lantern-light shimmers beneath the swells — the drowned gates of Ryūgū-jō.',
  },
  'fountain-of-youth': {
    skyTint: [0.55, 0.92, 0.88],
    fogPull: 0.10,
    bioBoost: 0.9,
    whisper: 'Sweet-water fragrance rises from the turquoise shallows ahead.',
  },
  'dragons-wales': {
    skyTint: [0.82, 0.54, 0.42],
    fogPull: 0.22,
    bioBoost: 0.0,
    whisper: 'Ash drifts down from the crags of Snowdonia — watch the clouds for wings.',
  },
  roc: {
    skyTint: [0.86, 0.72, 0.52],
    fogPull: 0.18,
    bioBoost: 0.0,
    whisper: 'A vast shadow sweeps across the waves — the Roc hunts these skies.',
  },
  'white-whale': {
    skyTint: [0.76, 0.84, 0.88],
    fogPull: 0.22,
    bioBoost: 0.1,
    whisper: 'Spouts like cannon smoke on the horizon — Mocha Dick’s hunting ground.',
  },
});

const DEFAULT_OMEN = Object.freeze({
  skyTint: [0.64, 0.70, 0.78],
  fogPull: 0.2,
  bioBoost: 0.25,
  whisper: 'Strange currents and quiet skies — old mariners mark these waters with dread.',
});

const NON_HAVENS = LEGENDS.filter((l) => l.kind !== 'haven' && ZONE_R[l.id]);

// Evaluate approaching atmospheric omen intensity [0..1] up to OMEN_REACH outside any legend rim.
export function omenAt(lat, lon) {
  let best = null;
  for (const l of NON_HAVENS) {
    const c = ZONE_C[l.id] || l;
    const dLon = ((lon - c.lon + 540) % 360) - 180;
    const d = Math.hypot((lat - c.lat) * M_PER_DEG, dLon * M_PER_DEG);
    const r = ZONE_R[l.id];
    const outer = r + OMEN_REACH;
    if (d > outer) continue;
    const u = d <= r ? 1 : Math.max(0, 1 - (d - r) / OMEN_REACH);
    const intensity = u * u * (3 - 2 * u);
    if (!best || intensity > best.intensity) {
      const prof = OMEN_PROFILES[l.id] || DEFAULT_OMEN;
      best = {
        legendId: l.id,
        name: l.name,
        dist: d,
        intensity,
        ...prof,
      };
    }
  }
  return best;
}
