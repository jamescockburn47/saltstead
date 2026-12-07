# V2 connected-voyage assessment — 12 September 2026

Follow-up implementation and current proof limits: [V2 revision](V2-REVISION.md).

**Verdict of the original assessment: partial pass.** The naval support/recovery premise and optional fishing
are worth keeping. The present first-use flow, standing orders, research and career
progression need a focused revision before V2 can be called well paced. The earlier
mechanical gates did not cover these interactions sufficiently.

This was an agent-led browser and deterministic-rule assessment, with independent
pacing and naval/career reviews. No production gameplay code, player data, commit or
deployment changed. Evidence lives in the disposable `media/playtest-v2/` directory.

## What was actually exercised

| Probe | Method | Result |
|---|---|---|
| Fresh pirate command | Guest → Port Royal → paid trial → actual outward/return sailing → earned cutter → two paid recruits → first career quarry. Actual physics, weather, traffic and encounters retained. | Starter took 515.8 active seconds. First quarry approach took another 300 seconds; its old plotted position was reached, with the fleeing target now about 996 m away. |
| Captain's optional verbs | Fresh sloop during the same outbound trial; actual P/E fishing and K gun drill, 130 active seconds. | Three fish worth 44 gold total; two drills raised gunnery to .216, equivalent to a 10.8% reload reduction. Preserving a whole catch failed because the mostly full locker lacked room; marking it for sale worked. |
| Naval aid under fire | Controlled brig, 65% hull/55% rig, ten hands including four tired/two wounded, initially anchored. Storeship 400 m away, patrol 650 m, pirate 450 m. Actual main-loop movement, signals and gunnery; no player firing. | Supplies-first: acknowledged in 2 s, still no transfer at 90 s and hull below 1%. Combat aid: first allied hit around 50 s, pirate sunk around 140 s, player survived at 21% hull with almost no rig. |
| Longer captain accounting | Production rules, fresh sloop, full brig and damaged brig, 5/10/20 active minutes, multiple standing orders. | Conservation remained sound; several orders offered poor or indistinct trade-offs. |
| Career failure and hull escalation | Focused actual-module counterexamples, independent review. | Allied-kill objective dead-end and gun-count-independent NPC broadside damage reproduced. |

Waiting was accelerated through fixed 50 ms main-loop steps; representative
screenshots were rendered and inspected. This establishes game-time pacing and
actual consequences, not how a human experiences every minute. The full campaign
was not played through. One starter probe was repeated after correcting the harness
to dismiss the normal new-hull briefing before clicking recruitment controls.

The acceptance criterion was useful consequences for distinct captain decisions,
clear next actions, recoverable setbacks and naval help with delay/exposure. Merely
counting clicks, selected order labels or timers was the counterexample to reject.

## Findings, in order of consequence

### 1. Naval assistance can leave a required operation impossible to finish

**Demonstrated defect.** In `navy-local-patrol`, an allied ship can sink the sole
mission pirate. The runtime records the target as resolved even when player hull
damage is below the required 25% contribution. Rescuing two people then completes
only the survivor objective. The quarry cannot respawn and the operation remains
active; the player must abandon it and return for fresh orders.

This clashes with the Navy's advertised cooperative role. Fix the contribution/
failure policy before tuning aid strength. Either recognise a meaningful commanded
naval action, allow eligible replacement quarry, or explicitly fail the attempt with
a clear recovery path. Never leave a live-looking objective whose subject is gone.

Sources: `src/main.js:2544`, `src/v2-runtime.js:77`,
`src/career-runtime.js:157`, `src/career-missions.js:62`.

### 2. Different NPC gun counts do not create different broadsides

**Demonstrated defect.** A one-gun pirate cutter and three-gun raider brig produced
the same six shots/hits and damage over the controlled 60-second comparison. Mission
gunnery uses gun count only to check that a vessel is armed; the assistance path also
fires a single ball per reload.

Ship size currently changes crew, motion and appearance more convincingly than
firepower. Use the declared gun count for bounded broadside output, then retune the
encounters. Simply multiplying current damage without testing would risk making the
already dangerous opening fights overwhelming.

Sources: `src/traffic-profile.js:23`, `src/sea-engagements.js:99`, `src/main.js:2544`.

### 3. The first upgrade hides the provisioning consequence of recruitment

**Measured.** The paid starter round trip took 8.6 game minutes and left 26.4 minutes
of stores for captain plus helmsman. Buying the earned cutter retained those stores.
Recruiting two more hands cut endurance to 13.2 minutes. The first quarry approach
reduced it to 8.2 minutes, before the quarry had been caught.

The accounting is correct. Its placement in the first-use flow is weak. A larger
company should prompt a visible preparation decision at recruitment, with new
endurance and an ordinary-priced next-operation victualling action beside it.
There is no evidence here for changing the global consumption rate: standard issue
lasts 35 active minutes and full lockers 40 at ordinary manning.

Sources: `src/captain-runtime.js:102`, `src/captain-runtime.js:264`,
`src/captain-pages.js:22`; browser `voyage.json`, states 06–13.

### 4. Captain's orders look deeper than the choices they currently provide

**Measured.** On the one-hand sloop, every standing order assigns the sole hand to
sailing and nobody to the requested task. All five buttons are offered. The early
passage is therefore a poor introduction to this new feature.

This does **not** mean the opening has nothing to do. The follow-up browser sample
confirmed that manual fishing and gun drill work and pay. They are optional captain
activities; they do not make the five no-effect crew orders meaningful.

On the damaged brig, Recover and Balanced assign almost the same rest/care effort.
After twenty minutes both clear tiredness and reduce three wounds to 2.7; Balanced
also repairs .18 aggregate hull/rig. A single carer needs 200 active minutes to clear
three wounds at the current rate. Dedicated Repair is a useful emergency burst:
24 stores are exhausted in about 229 seconds, restoring .24 aggregate hull/rig.
Thereafter the order silently leaves seven hands idle.

Show the allocation and expected effect before choosing. Disable no-effect orders
with a reason; give Recover a distinct care allocation; announce repair completion
or material exhaustion and return idle hands to routine work. Keep the useful
four-minute emergency repair decision instead of flattening all rates.

Sources: `src/captain-work.js:24`, `src/captain-work.js:55`,
`src/captain-work.js:97`, `src/captain-pages.js:35`, `src/gundrill.js:9`.

### 5. Research needs deduction and usable information, not raw event filing

**Observed and source-confirmed.** The fresh Jamaican voyage leads with the Dutchman
at the Cape and provisioning on the Grand Banks. An unrelated `route-plan · route-1`
button is offered under the Dutchman question. Every unresolved chain lists the
same latest twelve notes; older unselected evidence cannot be selected through that
view. Both Banks and Dutchman require visiting/doing the relevant thing before the
finding explains where or under which conditions to do it.

There is a sound foundation in observed evidence and a measured reckoning
comparison. The present presentation does not consistently deliver a useful new
choice. Start with a local, immediately actionable question; use readable note
labels, relevant candidates and accessible older evidence. Make the first clue guide
an uncompleted action, or honestly frame the result as a report rather than a route
unlock. The always-capable course pilot also limits the practical value of a drift
finding unless the player has a real navigation decision to apply it to.

Sources: `src/captain-pages.js:42`, `src/captain-research.js:77`,
`src/captain-research.js:87`, `src/captain-observations.js:35`.

### 6. The career needs geographical and tactical growth

**Observed.** Charting the first quarry lays a route to its current position. After
five minutes, the helmsman stopped there, leaving the fleeing coaster nearly a
kilometre ahead. Manual pursuit/replotting is possible but poorly explained by the
mission's chart action. The slow narrow-water rowing portions magnify this friction.

**Source-confirmed.** Ordinary operations, including regional capstones, use the
620 m harbour ring; two offshore stages use 1,500 m. Later stages add ships but little
geographical purpose. The relief route is cumulative distance plus arrival, allowing
circling outside home rather than a commissioned passage. Rescue proof also accepts
unrelated rafts, so the finale's rescued people need not be its victims.

Improve the first moving-contact chase with interception guidance or deliberate
tracked pursuit through the existing safe route planner. Give the expedition a real
destination and return condition, and bind operation casualties to their source.
A capstone should require different planning, not only more nearby hulls.

Sources: `src/career-runtime.js:8`, `src/career-runtime.js:54`,
`src/career-runtime.js:72`, `src/career-runtime.js:203`, `src/v2-runtime.js:119`.

### 7. Aid scarcity is defensible; the signal interface obscures the decision

The real fight demonstrates a useful choice between dealing with the threat and
trying to replenish. Keep physical response time and finite stocks. The UI should
explain a disabled request and show its prospective recipient and target. It
currently picks the first observable raider automatically, so a captain cannot
choose the important threat in a multi-ship fight.

The independent locality sample found no eligible combat support at the four exact
naval starts. That is a sampling result, not proof of global unavailability; it makes
clear feedback especially important. Do not solve unclear signals by spawning
instant reinforcements.

Sources: `src/signal-ui.js:63`, `src/v2-runtime.js:40`; `navy-support.json`.

### 8. Below-deck identity is stronger than the exterior large-hull camera

The parchment desk remains readable, but raw research labels and repeated individual
catch allocation add administrative weight. A 20-minute fishing party yields thirteen
catch decisions; the latest eight are shown first and older pending catches reappear
after allocation. They are queued, not lost. Batch preservation/sale would reduce
filing without removing the food-versus-gold choice.

In the controlled brig replacement, the default exterior camera was largely blocked
by sail while the hull was taking damage. This is a visual failure in that fixture;
a normal earned-brig upgrade still needs the matching probe. Hull changes preserve
the small-ship orbit distance. Check framing and sail obstruction before treating
large-ship command as visually finished.

Sources: `src/main.js:382`, `src/main.js:871`, `src/main.js:3289`;
`navy-assistance-underway.png`, `activity-catches.png`.

## What passed and should be preserved

- Damage and weakness leave useful alternatives; help can arrive late and still
  matter. The support comparison produced materially different outcomes.
- Fishing has real value and does not remove the need for fresh water. In the Banks
  rule experiment, a four-hand party's twenty minutes yielded 87 potential food
  portions or 248 sale value. This was a controlled productive ground, not a universal
  yield guarantee.
- Manual fishing and drills already reward attention during the opening passage.
- Faster material-consuming repair is a real short-term trade-off.
- Faction identity and the selected home give the command a clear purpose.

## Recommended next implementation pass

1. Repair the objective dead-end and NPC broadside scaling, with counterexamples.
2. Make one first-use loop work well: earned cutter → recruitment → visible
   victualling decision → legible interception → captured prize → home reward.
3. Give crew orders distinct effects and a clear end state; replace the first
   research exposure with a local useful question and readable evidence.
4. Add actual route/destination scope to one later operation, then repeat the
   connected-voyage assessment before multiplying content.

Do not add more systems or globally rebalance consumption on this evidence. A short
human playtest should follow that focused pass to judge enjoyment, attention and
acceptable quiet time. This assessment found specific failures; it does not certify
the remaining campaign as balanced.

## Evidence and checks

- `media/playtest-v2/voyage.json` and numbered screenshots: fresh starter and hunt.
- `activities.json`, `activity-catches.png`: manual fishing, drill and allocation.
- `navy-support.json`, naval screenshots: real aid under fire, controlled setup.
- `pacing-report.md`, `pacing-experiment.mjs`: actual-rule 5/10/20-minute comparisons.
- `naval-arc-assessment.md`: independent contribution/gunnery/arc counterexamples.
- Focused `verify-captaincy` passed; repeated pacing experiment output was identical.
  The full implementation gate was not rerun because production code was unchanged.
