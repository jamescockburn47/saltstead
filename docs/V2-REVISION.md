# V2 connected-loop revision — 12 September 2026

Local Tier B implementation following [the assessment](V2-PLAYTEST.md).
No commit, push or deployment. Existing unrelated boarding work is preserved.

## Changes supported by the assessment

- Naval career outcomes recognise actual commanded assistance only when its
  signal, recipient, target, live ally and mission contact agree. Essential losses
  fail explicitly and allow new orders. Rescue proof carries the wreck source.
- Both mission and ambient NPC fire use declared gun counts, capped at four
  balls per broadside. Each ball deals 45% of player-shot damage. Small player
  commands attract small patrol/cutter hunters. These are balance choices, not
  historical gunnery claims.
- Recruitment on the harbour panel and in the town tavern shows current and
  post-recruit food/water endurance and offers the same priced 20-active-minute
  food/water purchase. A four-hand cutter after the paid trial can afford this:
  300 gold minus 180 recruiting and 22 provisions leaves 98.
- Prize consumption, forecast and UI now use `fleet.js`'s three-hand requirement.
  Captain plus one retained helmsman plus one prize consumes for five people.
  Four hands before capture retains the helmsman; taking a prize with three
  remains a deliberate option to sail the flagship manually.
- Standing orders show allocations, expected effects and unavailability reasons.
  Convalescence assigns care by wounds; repair returns to Routine Watch when
  complete or out of material. Away parties reduce available gun crews.
- Research presents the local reckoning question first, readable relevant notes
  and access to older selected evidence. Findings are separate from submitting
  research with orders. Batch fish actions preserve fitting whole catches or
  mark the pending queue for sale without consuming a catch twice.
- A reported quarry starts a checked approach; sightings update its intercept.
  Lost sight, unsafe replanning, manual helm and hard handbacks end tracking.
  The first quarry is explicitly a damaged coaster, making its reduced speed
  visible and mechanically real.
- Relief orders name a different destination and require actual arrival, not
  circles near home. Every advertised navy home has a commissioned destination
  proven by the canonical coastline planner.
- The signal book offers recipient and target selectors with unavailable reasons.
  The larger-hull camera widens on acquisition; the town yard uses the same
  career-or-Atlas access decision as the committed purchase.

## Evidence and limits

Focused mechanical regressions cover the former failures, and independent review
reproduced the two town surfaces and inspected the real larger-hull camera.
The skill's separate blinded fixture trial passed; see its
[installation and evidence record](GAME-DEVELOPMENT-SKILL.md).

The connected prize probe exposed a misleading assumption in the earlier plan:
three prize hands were required, not two. It also distinguishes the required
coaster from an unrelated defensive boarding. Runs ending with an enemy boarding,
death or an unrelated prize are retained as failed completion attempts. They
establish encounter and control pressure, not a successful complete voyage.

Fixed-step acceleration establishes active-time consequences and integration.
It cannot establish felt waiting, enjoyment or full-campaign balance. The opening
paid trial still takes roughly 8.6 active minutes; optional fishing and gun drills
remain available, but a human pacing verdict is still needed. No broader career
or campaign completion claim is made by these focused probes.

Final command and connected-voyage results are recorded below.

### Retained failed approaches

| Attempt | Observed outcome | Interpretation |
|---|---|---|
| Dev server reload | The browser context disappeared during the return leg. | Harness fault from parallel Vite edits; the driver now excludes the development reload socket. |
| Static reported quarry | The original approach stopped at its old position about 996 m behind the moving target. | Confirmed gameplay defect; sightings now update a checked intercept. |
| Unrelated defensive victory | An ambient naval ship was boarded and captured; the first-coaster operation remained incomplete. | Must not be accepted as the required prize. The strengthened driver checks its target id. |
| Three-hand capture | Sending three hands to a prize left none to pilot the flagship. | A valid manual-sailing choice that the automated journey had failed to prepare for; recruitment now states the four-hand option. |
| Four-hand close approach | The coaster reached rig .01, but at 42 m separation an ambient patrol boarded the player first. | Valid pressure/setback evidence; not a complete prize voyage and not by itself proof that a human cannot manoeuvre successfully. |

These observations are retained even if a later driver succeeds. Later attempts
must use an explicit changed hypothesis and keep the same completion requirement.

### Revised comparative measurements

Production-rule runs repeated identically. For a brig with twelve hands, five
initially tired, three wounded and 24 repair stores over 20 active minutes:
Routine Watch repaired .18 aggregate condition and treated .30 wounds;
Convalescence repaired nothing and treated .90 wounds; dedicated Repair repaired
.24, consumed its 24 stores, then returned to Routine Watch. These are distinct
trade-offs; they do not establish human enjoyment of the waiting.

In the controlled anchored, injured brig comparison, supplies-first received
water by about 121 active seconds. At 150 seconds it retained 25.6% hull versus
16.6% with combat assistance, but the assistance branch had sunk the attacker by
151 seconds; the supplies branch still faced it and fell to 8.1% hull by 211
seconds. Report the different time horizons and consequences, rather than treating
one terminal hull percentage as a universal preference. Neither run had page errors.

The signal selector check also required actual-output revision: the opening guide
and Feedback control overlapped its menu. Scoped visibility while the menu is open,
bounded scrolling, separate labelled fields and a foreground layer now keep the
controls readable. Closing the menu restores the guide and Feedback control.

### Verification status

- `npm run verify`: passed, including the complete canonical headless gate.
- `npm run build`: passed. The existing large-bundle warning remains; no new
  bundle-size readiness claim is made.
- `npm run verify:v2`: passed after independent review and the forecast correction.
- `npm run live:v2`: passed during the captain revision; focused sea/SignalUI check
  passed again after the final overlay and layout corrections.
- `node scripts/live-v2-support-comparison.mjs URL`: passed as a measured comparison,
  with no browser errors; outcomes and limitations are above.
- `node scripts/measure-v2-pacing.mjs`: repeated production-rule output identical.
- Skill scaffold validation, installed-payload comparison and ZIP integrity: passed.
- Skill consumer forward evaluation: passed on the single stated synthetic fixture.

### Final first-prize verdict: incomplete proof

The final ordinary-start run completed the paid trial, acquired its earned cutter,
hired four hands, bought 20 active minutes of food and water, accepted the first
orders, found the moving quarry and crippled it with one chain ball. It did not
capture and deliver the required prize. The probe correctly exited with failure.

The driver reached 10.56 m separation. Its final correction could match heading
(0.019 radians error) and speed (0.023 m/s difference), but it matched while still
too far astern: proximity and parallel motion do not satisfy the longitudinal
overlap and rail separation required by `alongside`. No mission-target grapple
timer started. Ambient patrol `esc-1` boarded at about simulation t918; the exact
target assertion rejected this as completion. Raw evidence is retained in
`media/v2-prize/voyage.json` and `media/v2-prize/runs/`.

This is a demonstrated bot control limit, not proof that a player cannot complete
the voyage. The full acquisition-to-delivery acceptance criterion remains open.
The next discriminating check is a human-controlled approach, or a driver that
measures all production alongside conditions before matching speed; repeat the
unchanged capture-and-return requirement if that mechanism passes. Do not weaken
boarding rules or grant progress to turn this failed journey green. No full-loop
or release-readiness claim is made.
