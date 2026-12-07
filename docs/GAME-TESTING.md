# Saltstead gameplay evidence

Use the independently installed development skills described in the
[skill record](GAME-DEVELOPMENT-SKILL.md) for the method; this page names the
project's executable probes. Treat the V2
assessment and revision as an example, not a reason to run every probe for a small
change.

## Commands and claims

| Command | What it establishes |
|---|---|
| `npm run verify` | Canonical deterministic gate (all `verify-*.mjs` scripts, `verify:v2`, `verify:harbour`, hook parity, dynamic 300-line & pure-module isolation); core arithmetic, eligibility, conservation, provenance, replay, saves, routing and module boundaries. |
| `npm run verify:harbour` | Generated berth byte-check + harbour physics, automatic grounding recovery, manoeuvres and runtime arrival/castoff. |
| `npm run live:harbour -- URL` | Real browser main-loop harbour berthing, grounding recovery and castoff across Sloop, damaged Brig and Galleon. |
| `npm run build` | Production bundle can compile; not a gameplay or visual verdict. |
| `npm run live:v2` | Fresh faction/home entry, seven desk pages, narrow viewport, real interior station, harbour purchase/Continue, signal transfer, misconduct, truce and distress integration. |
| `npm run live:v2-prize -- URL` | Ordinary paid trial → earned cutter → paid crew and provisions → moving quarry → combat → capture → home sale. Rejects a different captured ship or a granted outcome. See current verdict before treating this as passing evidence. |
| `node scripts/measure-v2-pacing.mjs` | Production captain rules over 5/10/20 active minutes, with declared damaged/healthy fixtures. JSON on stdout; compare rates, resource costs and distinct choices. |
| `node scripts/live-v2-support-comparison.mjs URL` | Controlled damaged brig: ask for stores versus combat aid, actual local contacts and main-loop gunnery/transfer. Compare the same active time as well as terminal outcomes. |
| `npm run live:navigation -- URL` | Actual safe planner, pilot, wind, current and hull physics, including a damaged brig while the captain works below. Its isolated setup is not evidence of natural encounter frequency. |

`URL` normally points to a local Vite server. Probe the chosen port; the existing
development session uses `http://127.0.0.1:5199`. Node and browser tooling follow
the project lockfile. Skill packaging additionally uses Python's standard library
(validated with Python 3.13.7); it has no game runtime dependency.

## Preserve the evidence

Disposable raw runs and screenshots go under `media/`. Keep the commands, measured
values, fixture disclosures, verdict and unresolved limits in a versionable doc.
Do not depend on an ignored screenshot directory as the sole memory of a finding.
Retain the maintained probe source so another developer can reproduce it.

The prize driver accelerates waiting with fixed 50 ms production main-loop steps
and samples rendering for inspection. It retains weather, generated traffic,
encounters, stores, damage and real input effects. It grants no gold, hull, crew,
enemy damage or progress. It also disables only Vite's development hot-reload
socket: parallel source edits must not reload the browser halfway through a voyage.
This does not alter production game mechanics. Disclose the bot's control strategy;
its failure to manoeuvre is not automatically proof that a human cannot succeed.

The support comparison deliberately creates an injured brig and nearby vessels.
It proves the comparative response under that setup; it does not prove that those
ships naturally appear at that frequency, that a fresh player can acquire that
brig, or that an entire campaign is balanced.

## Acceptance examples

- A repair selection must change repaired condition and material consumption;
  displaying the selected order is insufficient.
- Naval support must affect real combat or deliver actual donor stock and leave
  the career in a completable or clearly failed/retryable state.
- A prize must be the operation's required hull, taken afloat and delivered home;
  winning an unrelated defensive boarding is not completion.
- A camera or interior claim requires inspection of the actual player view.
  Numeric distance, mesh counts and screenshot creation alone do not pass it.
- A forecast must include the actual shared prize-crew requirement. Verify the
  default public API as well as a caller that happens to pass correct overrides.

Current evidence: [assessment](V2-PLAYTEST.md), [revision record](V2-REVISION.md),
[independent review](V2-REVISION-REVIEW.md), and
[skill forward evaluation](GAME-DEVELOPMENT-SKILL.md).
