// "Here Be Dragons" rumour & chart-clue trail.
// Tavern yarns, sea hails, derelict logs, and smugglers sketch charcoal circles
// onto the world chart that sharpen as more clues are collected. Pure: no THREE/DOM.

import { LEGENDS } from './legends.js';
import { unit2 } from './noise.js';

export const MYTH_LEADS = Object.freeze(
  LEGENDS.filter((l) => l.kind !== 'haven').map((l) => ({
    id: l.id,
    name: l.name,
    lat: l.lat,
    lon: l.lon,
    hint: l.pitch.split('.')[0] + '.',
  })),
);

// Discover a new rumour (stage 1: wide charcoal circle) or sharpen an existing
// one (stage 2: tight exact mark). Deterministic given seed.
export function discoverRumour(existing = {}, source = 'tavern', seed = 1) {
  const next = { ...existing };
  const candidates = MYTH_LEADS.filter((m) => (next[m.id]?.stage || 0) < 2);
  if (!candidates.length) return { rumours: next, lead: null, text: null };

  // Prefer unfound legends first unless source is 'smuggler' (who sharpens/pinpoints).
  const unfound = candidates.filter((m) => !next[m.id]);
  const pool = (source === 'smuggler' && candidates.length) ? candidates : (unfound.length ? unfound : candidates);
  const idx = Math.floor(unit2(seed * 7.3 + Object.keys(existing).length * 13.1, 29.7) * pool.length);
  const pick = pool[idx];
  const prevStage = next[pick.id]?.stage || 0;
  const stage = source === 'smuggler' ? 2 : Math.min(2, prevStage + 1);

  // Stage 1 has a deterministic offset so the circle feels like a real sailor's rough sketch.
  const offLat = stage === 1 ? (unit2(seed * 3.1, pick.lat) - 0.5) * 2.2 : 0;
  const offLon = stage === 1 ? (unit2(pick.lon, seed * 5.7) - 0.5) * 2.6 : 0;

  next[pick.id] = {
    id: pick.id,
    name: pick.name,
    stage,
    lat: pick.lat + offLat,
    lon: pick.lon + offLon,
    radiusDeg: stage === 1 ? 3.2 : 1.0,
    source,
  };

  const label = stage === 1
    ? `Chart rumour sketched (${pick.name}): "${pick.hint}" Open M to see the inked circle.`
    : `Chart mark sharpened (${pick.name}): exact waters pinned on your world chart (M)!`;
  return { rumours: next, lead: next[pick.id], text: label };
}

export function chartRumourMarks(rumours = {}) {
  return Object.values(rumours)
    .filter((r) => r && Number.isFinite(r.lat) && Number.isFinite(r.lon))
    .map((r) => ({
      id: r.id,
      lat: r.lat,
      lon: r.lon,
      radiusDeg: r.radiusDeg || (r.stage >= 2 ? 1.0 : 3.2),
      label: r.stage >= 2 ? `${r.name} (Pinned)` : `Here be ${r.name}?`,
    }));
}
