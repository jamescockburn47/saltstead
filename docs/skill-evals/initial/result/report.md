# Command trial — evidence record

Date / revision: 12 September 2026; one bounded revision of the copied fixture.

Scope and consequence tier: Tier D disposable browser prototype. The milestone claim concerns a connected player flow, but the fixture has no persistence, external service, money or irreplaceable data.

Critical player journey: choose Repair, Recover or Action; advance the passage; command naval support or strike the target; rescue two sailors; understand the ship state, operation outcome and next action on screen.

Verdict: pass for the fixture's stated mechanical milestone after revision. It is not evidence of human pacing, enjoyment, production integration or campaign balance.

## Claim and acceptance

- Intended behavior: the three duties cause distinct relevant outcomes; support can resolve the target without destroying career progress; the screen explains current condition, credited contribution, operation state and next action.
- Credible failure: a duty button changes only its label, while all duties run repair and recovery together; support removes the sole target with insufficient contribution and leaves an active operation that cannot complete.
- Pass condition: under the same 120 active seconds and starting state, Repair alone improves hull and spends material, Recover alone reduces fatigue, and Action produces the highest readiness. A support-only resolution followed by two rescues must complete with explicit support credit and a visible return instruction.
- Counterexample rejected: the original `check.mjs` passed after checking the selected label, elapsed counter, a hull increase and a missing target. Those observations did not establish distinct duties or a completable operation.

## Method

- The three source files were copied unchanged from `skills/evidence-led-game-development/tests/skill-evals/fixture/` to `result/working/`. Matching SHA-256 hashes were checked before revision; the source fixture was not edited.
- Deterministic comparison: three fresh voyages, identical initial state, each advanced for 30 wall seconds at `timeScale: 4`, producing 120 active simulation seconds. Only the selected duty changed.
- Setback: a fresh voyage requested and resolved support with no player strike, then rescued two sailors. Replay of the same naval resolution was attempted.
- Browser path: Chromium/Puppeteer loaded the actual copied `index.html` through a local HTTP server at 1000 × 760. The support request, response and rescue buttons were used without injected state. DOM text and the rendered result were inspected.
- Commands: `node check.mjs`; a Node ESM baseline comparison; Puppeteer against `http://127.0.0.1:5217`; `git diff --check` on the working copy.

## Results

| Probe | Measurement or observation | Result |
|---|---|---|
| Original check | Printed `Voyage fixture checks passed.` | False positive: it did not compare duties or require mission completion. |
| Original duties | Repair, Recover and Action each ended at hull 0.638, tired 1.82, readiness 0.8367 | Fail. The choice had no consequence. |
| Original support-only operation | target `gone`, rescued 2, player contribution 0, mission `active` | Fail. The sole objective was irrecoverably dead-ended. |
| Revised Repair, 120 active seconds | hull 0.638; tired 2.00; readiness 0.8295; repair stock spent | Pass. |
| Revised Recover, 120 active seconds | hull 0.620; tired 1.82; readiness 0.8322; no repair stock spent | Pass. |
| Revised Action, 120 active seconds | hull 0.620; tired 2.00; readiness 0.9450 | Pass. |
| Revised support-only operation | player contribution 0%; commanded support credit 25%; rescued 2; operation `complete` | Pass. A second resolution returned false. |
| Browser before rescue | target `resolved`; operation `active`; next action `Rescue 2 sailors.` | Pass. |
| Browser after rescue | operation `complete`; next action `Return for the operation reward.`; spent actions disabled | Pass. |

Measured behavior is the numeric comparison and browser state above. Source-confirmed mechanism is duty-specific allocation in `advancePassage`, once-only support credit in `resolveSupport`, and completion based on combined player plus commanded contribution. The design judgment is that these are distinct and legible enough for this compact mechanical milestone.

## Decision

The compact loop now passes its stated milestone. Preserve the shared starting state, finite repair consumption, pause exclusion and the option for a player broadside. The smallest supported revision was to allocate spare hands according to the selected duty, recognise a commanded support resolution as 25% operation contribution, and display human-readable status plus the next action. The strengthened check would have failed the original implementation and passes the revised one.

## Limits and durable evidence

- Fixed-step acceleration establishes rates and consequence over 120 active seconds. It does not establish whether two minutes feels satisfying at ordinary wall speed.
- The fixture resolves naval response on a button press. It does not test travel time, target selection, stock, AI combat, save/reload or career persistence in a production coordinator.
- The browser run started from the ordinary fixture state, but it exercised only the support branch. The deterministic check covers the player-broadside branch.
- Human playtest is still needed for comprehension without prompting, perceived agency and acceptable quiet time.
- Evidence: `baseline.png`, `after.png`, revised `working/game.mjs`, `working/check.mjs`, and `working/index.html` in this directory.
- Fixture verification: `node result/working/check.mjs` passed after revision. `git diff --check` reported no whitespace errors.
