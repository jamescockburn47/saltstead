import { STORY_SITES, STORY_BY_ID, STORY_CHAPTERS, STORY_EFFECTS } from './story-catalogue.js';
export { STORY_SITES, STORY_CHAPTERS, STORY_EFFECTS } from './story-catalogue.js';
const HULL_ORDER = ['sloop', 'cutter', 'schooner', 'brig', 'corvette', 'frigate', 'galleon'];
const siteById = id => typeof id === 'string' && Object.hasOwn(STORY_BY_ID, id) ? STORY_BY_ID[id] : null;
const uniqSites = value => [...new Set(Array.isArray(value) ? value : [])].filter(id => siteById(id));

export function acceptStory(raw, legacyWon = []) {
  const completed = uniqSites(raw?.completed);
  // Only legacy won[] entries carry proof; chart logs and visits never do.
  for (const id of uniqSites(legacyWon)) if (!completed.includes(id)) completed.push(id);
  return { completed, xp: completed.reduce((sum, id) => sum + STORY_BY_ID[id].xp, 0) };
}
export function storyStatus(story) {
  const s = acceptStory(story);
  const chapters = STORY_CHAPTERS.map(c => {
    const proofs = STORY_SITES.filter(site => site.chapter === c.id && site.id !== 'davy-jones' && s.completed.includes(site.id)).length;
    return { ...c, proofs, complete: proofs >= 2 };
  });
  return { ...s, chapters, seals: chapters.filter(c => c.complete).length,
    finale: s.completed.includes('davy-jones'), rank: Math.floor(s.xp / 300) + 1 };
}
export function storyObjective(id) { return siteById(id)?.objective || ''; }
export function acceptDiveCounts(raw) {
  return Object.fromEntries(['plate-fleet', 'ryugu'].map(id => [id,
    Number.isFinite(raw?.[id]) ? Math.max(0, Math.min(1000000, Math.floor(raw[id]))) : 0]));
}

// A committed domain action is the evidence. This does not infer success from a visit.
// Callers apply the returned ledger and purse together, then persist one snapshot.
export function completeStory(story, event) {
  const s = acceptStory(story), site = siteById(event?.site);
  if (!site || s.completed.includes(site.id) || event.action !== site.action) return null;
  if (site.action === 'bank' && (storyStatus(s).seals < 3 || !Number.isFinite(event.amount) || event.amount < 1000)) return null;
  if (site.action === 'rim-passage' && !(event.arc >= 2.2 && event.seconds >= 8 && event.clean === true)) return null;
  if (site.action === 'passage' && !(event.seconds >= 20 && event.crossed === true && event.alive === true
      && (site.id !== 'umibozu' || event.silent === true))) return null;
  if (site.action === 'escape' && !(event.salvaged === true && event.sailed >= 200 && event.alive === true)) return null;
  if (site.action === 'evaded' && event.chargeMissed !== true) return null;
  const next = acceptStory({ completed: [...s.completed, site.id] });
  return { story: next, completed: site.id, reward: { gold: site.gold, xp: site.xp,
    crewExperience: .025, relic: site.relic } };
}
export function storyModifiers(story) {
  const ids = acceptStory(story).completed;
  const amount = effect => Math.min(STORY_EFFECTS[effect].cap,
    ids.filter(id => STORY_BY_ID[id].effect === effect).length * STORY_EFFECTS[effect].amount);
  return { speed: 1 + amount('speed'), reload: 1 - amount('reload'),
    rigDamage: 1 - amount('rig'), repairCost: 1 - amount('repair') };
}
// A captain can always keep or replace the class already owned. New upper rungs
// require regional proofs as well as the existing gold price.
export function storyHullAccess(story, targetId, currentId = 'sloop') {
  const target = HULL_ORDER.indexOf(targetId), current = HULL_ORDER.indexOf(currentId);
  if (target < 0) return { allowed: false, reason: 'Unknown hull.' };
  if (target <= Math.max(2, current)) return { allowed: true, reason: '' };
  const status = storyStatus(story), required = { brig: 1, corvette: 2, frigate: 3 }[targetId];
  const allowed = targetId === 'galleon' ? status.finale : status.seals >= required;
  return { allowed, reason: allowed ? '' : targetId === 'galleon'
    ? 'Complete the Broken Atlas finale at Davy Jones’ Locker.'
    : `Earn ${required} regional chapter seal${required > 1 ? 's' : ''} (two different legends per region).` };
}
export function storyHaven(havenId, story) {
  const status = storyStatus(story), chapter = status.chapters.find(c => c.haven === havenId);
  return chapter ? { ...chapter, leads: STORY_SITES.filter(s => s.chapter === chapter.id && !status.completed.includes(s.id)) } : null;
}
