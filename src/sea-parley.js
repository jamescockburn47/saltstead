// Immediate Sea Hail & Parley — pure rules, no THREE or DOM.
// Lets captains within speaking range demand bloodless surrender, trade fresh
// provisions with supply vessels, aid distressed ships, or swap sea rumours.

import { profileFor } from './traffic-profile.js';
import { attitude } from './faction.js';

export const HAIL_RANGE = 185; // game metres: speaking-trumpet distance

// Deterministic bloodless-surrender odds [0..1] for an unarmed vessel.
export function surrenderScore(player, target) {
  if (!target || target.looted || target.type === 'derelict') return 0;
  const prof = profileFor(target);
  if (target.type === 'navy' || target.type === 'raider') return 0;
  const gunEdge = Math.max(0, (player.guns || 1) - (prof.guns || 0));
  const crewEdge = Math.max(0, (player.crew || 0) - (prof.crew || 0));
  const rigHurt = 1 - (target.condition?.rig ?? 1);
  const hullHurt = 1 - (target.condition?.hull ?? 1);
  const relicBonus = player.relics?.includes('kraken-figurehead') ? 0.28 : 0;
  const indiamanStubborn = target.type === 'indiaman' ? -0.25 : 0;
  const score = 0.22 + gunEdge * 0.14 + crewEdge * 0.05 + rigHurt * 0.45 + hullHurt * 0.35 + relicBonus + indiamanStubborn;
  return Math.max(0, Math.min(0.98, score));
}

// Compute available speaking-trumpet parley actions for a hailed hull.
export function parleyOptions(player, target) {
  if (!target || target.looted || target.type === 'derelict') return [];
  const prof = profileFor(target);
  const att = attitude(target.type, player.faction || 'pirate');
  const actions = [];

  // 1. Aid a distressed ship (any faction!).
  if (target.drama === 'distress' && !target.aided) {
    actions.push({
      id: 'aid-distress',
      label: 'Lend timber & hands to patch her — earn 180 gold & crew morale',
      rewardGold: 180,
      moraleDelta: 0.16,
      requiresRepair: false,
    });
  }

  // 2. Demand bloodless surrender (unarmed traders/Indiamen when player is pirate or outguns).
  if ((target.type === 'trader' || target.type === 'indiaman') && !target.routed && player.faction === 'pirate') {
    const chance = surrenderScore(player, target);
    const pct = Math.round(chance * 100);
    const tribute = Math.max(60, Math.round((target.purse || 140) * 0.65));
    actions.push({
      id: 'demand-surrender',
      label: `Demand she strike her colours (${pct}% chance · ${tribute} gold tribute, no bloodshed)`,
      chance,
      tribute,
      succeeds: chance >= 0.55,
    });
  }

  // 3. Buy mid-ocean water & provisions from supply vessels or non-hostile traders.
  if (att !== 'hunt' && (prof.supplies || target.type === 'trader')) {
    const cost = prof.supplies ? 32 : 45;
    actions.push({
      id: 'buy-supplies',
      label: `Buy fresh water & salt beef · ${cost} gold`,
      cost,
      food: prof.supplies ? 24 : 14,
      water: prof.supplies ? 32 : 18,
      disabled: (player.gold || 0) < cost,
    });
  }

  // 4. Swap sea rumours / mythic leads (non-hostile living vessels).
  if (att !== 'hunt' && !target.rumourShared) {
    actions.push({
      id: 'swap-rumour',
      label: 'Hail her master for sea news & legend rumours (free)',
    });
  }

  // 5. Friendly Navy salute & escort inquiry.
  if (target.type === 'navy' && att === 'neutral') {
    actions.push({
      id: 'navy-salute',
      label: 'Dip ensign & report raider sightings (+morale)',
      moraleDelta: 0.08,
    });
  }

  return actions;
}

// Human-readable hull draft / cargo fullness label for Spyglass & Hail cards.
export function cargoEstimateLabel(target) {
  if (!target) return 'Unknown trim';
  if (target.type === 'derelict') return 'Ghostly drift — untouched hold';
  if (target.type === 'navy') return 'Man-of-war — shot & powder';
  if (target.type === 'raider') return 'Light & hungry — plundered locker';
  const purse = target.purse || 100;
  if (purse >= 350) return 'Deep waterline — rich treasure hold';
  if (purse >= 180) return 'Laden merchant — full cargo';
  return 'Light coastal trim';
}

export function dramaLabel(target) {
  if (!target?.drama) return '';
  return {
    convoy: 'Escorted Convoy Lead',
    'convoy-escort': 'Convoy Escort',
    'chase-prey': 'Fleeing Raider Attack!',
    'chase-hunter': 'Pursuing Merchant Prey',
    distress: 'In Distress — Signal Flare!',
    approach: 'Coastal Harbour Traffic',
  }[target.drama] || '';
}
