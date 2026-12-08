import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

// Explicit legacy allowlist for pre-V2 files over 300 logical lines.
const LEGACY_OVER_300 = new Set([
  'flora.js', 'main.js', 'mapui.js', 'merchantlayer.js', 'ocean.js',
  'seafacts.js', 'shanties.js', 'shantybox.js', 'ship.js', 'waves.js', 'wildlifelayer.js',
]);

// Dynamic 300-logical-line cap across every src/*.js module outside the explicit legacy set.
const srcFiles = readdirSync('src').filter(f => f.endsWith('.js')).sort();
for (const file of srcFiles) {
  if (LEGACY_OVER_300.has(file)) continue;
  const source = readFileSync(`src/${file}`, 'utf8');
  const logical = source.split('\n').filter(line => line.trim() && !line.trim().startsWith('//'));
  assert(logical.length <= 300, `src/${file}: ${logical.length} logical lines exceeds 300`);
}

// Pure-module isolation gate (comment-stripped): zero THREE or DOM references in pure V2/harbour/boarding modules.
const PURE_MODULES = [
  'boarding-ai.js', 'boarding-approach.js', 'boarding-camera.js', 'boarding-ground.js',
  'boarding-navigation.js', 'boarding-skill.js', 'boarding-space.js', 'boarding.js',
  'captain-catches.js', 'captain-layout.js', 'captain-research.js', 'captain-state.js', 'captain-work.js',
  'career-missions.js', 'career-operation-rules.js', 'career-runtime.js', 'career.js',
  'crew-recovery.js', 'harbour-manoeuvre.js', 'harbour-physics.js', 'harbour-water.js',
  'helm-pilot.js', 'port-policy.js', 'port.js', 'quarry-pilot.js',
  'sea-engagements.js', 'signal-rules.js', 'signal-runtime.js', 'traffic-profile.js', 'voyage-v2-state.js',
  'ocean-regions.js', 'voyage-pace.js', 'traffic-density.js', 'sea-parley.js', 'port-economy.js', 'tavern-recruits.js',
  'myth-mechanics.js', 'myth-omens.js', 'myth-rumours.js', 'myth-relics.js',
];
const stripComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
const hasForbidden = s => /\bfrom\s+['"]three['"]|\bTHREE\b|\bwindow\b|\bdocument\b|\blocalStorage\b/.test(stripComments(s));
assert(hasForbidden('import * as THREE from "three";'), 'counterexample catches THREE import');
assert(hasForbidden('const x = window.location;'), 'counterexample catches DOM global');
assert(!hasForbidden('// Pure: no THREE/DOM\nexport const x = 1;'), 'comments do not cause false positives');
for (const file of PURE_MODULES) {
  const source = readFileSync(`src/${file}`, 'utf8');
  assert(!hasForbidden(source), `src/${file} leaked THREE or DOM reference into a pure module`);
}

// v2-runtime.js keeps THREE out of orchestration (belowCamera lives in ship-camera.js).
const v2Runtime = readFileSync('src/v2-runtime.js', 'utf8');
assert(!/\bfrom\s+['"]three['"]/.test(stripComments(v2Runtime)), 'v2-runtime.js must not import three');

// Core main.js V2 integration hooks.
const main = readFileSync('src/main.js', 'utf8');
assert(main.includes('this.v2.update(dt)'), 'actual sea frame advances captaincy');
assert(main.includes('readiness.speedFactor') && main.includes('readiness.handlingFactor'), 'actual physics uses readiness');
assert(main.includes('walkInterior(this.v2.layout'), 'walking uses the rendered rooms');
assert(main.includes('this.v2.belowCamera()'), 'below decks has an actual interior camera');
assert(!main.includes('THE ROCKET GOES UP'), 'retired rocket support cannot remain');
assert(main.includes('this.hullAccess(deal.hull)'), 'career access governs committed ship purchase');
const bad = main.replace('this.hullAccess(deal.hull)', 'storyHullAccess(this.story,deal.hull,this.hullId)');
assert(!bad.includes('this.hullAccess(deal.hull)'), 'regression counterexample removes the integrated purchase gate');

// Every scripts/verify-*.mjs file must be wired into package.json's canonical verify chain.
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const verifyChain = `${pkg.scripts.verify} ${pkg.scripts['verify:v2']} ${pkg.scripts['verify:harbour']}`;
for (const file of readdirSync('scripts').filter(f => /^verify-.*\.mjs$/.test(f))) {
  assert(verifyChain.includes(`scripts/${file}`), `scripts/${file} is missing from canonical npm run verify`);
}

console.log(`V2 structure: ${srcFiles.length} src modules checked (dynamic 300-line cap, ${PURE_MODULES.length} pure modules isolated, all verify scripts wired).`);
