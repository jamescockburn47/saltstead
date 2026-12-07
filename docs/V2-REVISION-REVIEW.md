# V2 revision review — 12 September 2026

## Scope and verdict

Tier B, bounded fresh review of voyage preparation and pursuit: `quarry-pilot.js`,
`victualling-ui.js`, `ship-camera.js`, the relevant `main.js` / `v2-runtime.js`
hooks, the harbour and town transaction surfaces, and
`verify-voyage-preparation.mjs`. A focused rereview covered the shared prize-crew
quantity, the first-prize coaster, and NPC broadside changes. The critical journeys
were (1) buying and seeing a new hull without losing the deck, (2) understanding and
affording food and water after recruitment and capture, and (3) following a moving
operation target until sight or the safe route is lost.

No release-blocking defect remains in this slice. Two stale town surfaces found at
the start of review were corrected by the integrating agent and then reproduced in
the real browser UI: the tavern now states endurance before and after another
recruit and sells the same 20-active-minute food/water load as the harbour panel;
the town yard now asks the combined career-or-Atlas hull gate used by the actual
purchase mutation.

## Findings and limits

1. **Resolved — town victualling was absent.** In a controlled browser fixture using
   the real `AdventureUI`, `VoyageV2.service`, and `CaptainRuntime`, a three-hand
   Cutter with the observed post-trial stores displayed 13 active minutes, 10 after
   a fourth recruit, and an enabled 13-gold victualling action. Clicking it changed
   the chest from 180 to 167, filled food/water to 16/20, and changed the displayed
   endurance to 20 minutes. The transaction remained the captain runtime's atomic
   purchase; the UI did not reproduce its arithmetic.

2. **Resolved — town shipwright used stale story-only access.** With a Schooner and
   one completed pirate career operation, `g.hullAccess('brig')` returned
   `{allowed: true, source: 'career'}` while the story path remained unavailable.
   The actual town yard rendered an enabled `Build Brig · 3000 gold` action. The
   purchase itself rechecks `g.hullAccess` in `main.js`, so a stale panel cannot
   bypass the mutation gate.

3. **Pursuit and safety behaviour is coherent.** A sighting advances the plotted
   intercept; every refresh calls `maps.onCourse`, whose production implementation
   uses `laneRoute` at the current hull clearance. A failed replan ends tracking
   without substituting a direct leg. Losing sight ends updates while retaining the
   last safe course (reproduced explicitly). A hard helm-watch verdict first clears
   route, course, trim and motion in `main.js`; the same frame then makes
   `QuarryPilot` drop its tracking id. Taking the wheel, grounding, and entering an
   adventure also stop tracking.

4. **The focused gate is layered, not a full live safety proof.** Its quarry fixture
   deliberately stubs `maps.onCourse`; it proves the pilot honours rejection but
   does not itself execute coastline routing. The existing navigation gates cover
   that planner, and the current live first-voyage evidence used the real main loop,
   maintained pursuit from the initial report through repeated sightings, and
   reached close action without grounding. The latest live driver correctly refused
   to treat an ambient defending vessel (`esc-1`) as the mission target, so that run
   does not prove target boarding, capture, return, or sale. No threat, target
   condition, progress, or economy state was granted in that evidence.

5. **Camera framing passed actual-output inspection, with a durable-check gap.** A
   real 1440×900 render immediately after `setHull(galleon)` contained the complete
   hull and working deck at the new 34.5-unit camera distance. The near sail crosses
   behind the left HUD, but the white HUD remains legible. The maintained focused
   check only asserts camera distance arithmetic; its console claim that camera
   “framing passed” is therefore stronger than the executable evidence. A later
   camera regression could remain green until a visual playtest catches it. This is
   an assurance gap, not a defect observed in the current output.

6. **Resolved on rereview — prize crews now consume from the shared quantity.**
   `PRIZE_CREW` is three in `fleet.js`; captain context, live updates, voyage
   forecasts, the victualling book, and both recruitment surfaces now use that
   constant or the actual fleet-derived count. The counterexample is one retained
   helmsman, one captain and one three-hand prize: five mouths, not the former four
   or a report-only two. The first rereview found that `CaptainRuntime.forecast`
   still defaulted its explicit `prizeCrew` argument to zero, overriding the new
   context default. After correction, `mouths()`, `report()` and `forecast()` each
   use five; 60 active seconds consume exactly 1 food and 1.25 water. The maintained
   gate now asserts the five-mouth forecast as well as report endurance. The town
   rerun also rendered “A prize needs 3 hands; 4 keeps a helmsman aboard” and retained
   the verified 13-gold, 13-to-20-minute transaction.

7. **Naval broadside and first-prize corrections pass focused review.** The first
   career quarry is a coaster with 85% hull and 35% rig, and that condition survives
   career save validation before `MerchantLayer.spawn` copies it to the live damage
   ledger. Its torn rig makes the opening quarry catchable without changing the
   player's hull or granting a capture. Prize delivery evidence is bound to the
   operation target id; an ordinary traffic prize is rejected. NPC fire now emits
   one deterministic ball per declared gun, capped at four per broadside; the mission
   engagement loop also caps its combined output at four balls per simulation step.
   Each ball uses 45% of player-shot damage, so a three-gun
   brig has a strictly larger possible broadside without multiplying the old opening
   damage wholesale. The production mission update, ambient hunter and commanded-aid
   paths all call the same `npcBroadside` / `applyNpcShot` rules. Focused checks cover
   one-versus-three gun output, bounded opening damage, actual merchant sinking,
   player wounds, harbour truce, and rejected unrelated mission outcomes. Across
   1,000 deterministic seeds at 210 m, one gun averaged 0.043 hull / 0.054 rig damage
   per broadside and three guns averaged 0.131 / 0.162. This is a rules comparison,
   not a claim about human combat pacing.

## Evidence run

- `npm run verify:v2` — pass after the prize-crew forecast correction.
- `node scripts/verify-voyage-preparation.mjs` — pass.
- `node scripts/verify-v2-structure.mjs` — pass.
- `node scripts/verify-captaincy.mjs` — pass.
- `node scripts/verify-adventure.mjs` — pass.
- `node scripts/verify-sea-engagements.mjs` — pass.
- `node scripts/verify-career-runtime.mjs` — pass.
- `node scripts/verify-fleet.mjs` — pass.
- `node scripts/verify-v2-saves.mjs` — pass.
- Browser town regression against the running Vite build — pass for quoted
  endurance, price, atomic state change, and career-derived yard access.
- Rendered Galleon camera inspection at 1440×900 — pass for whole-hull containment
  and readable controls.
- `media/v2-prize/voyage.json` — useful partial first-use evidence through close
  action; expressly not completion evidence because the recorded approach rejected
  the non-mission vessel it reached (`boarded: false`, `boardedId: "esc-1"`).

Residual action: retain or add one rendered post-purchase hull assertion when the
current live journey is stabilised. It is not proportionate to build a separate
browser harness solely for this small camera function.
