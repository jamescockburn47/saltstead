# Saltstead connected-world assessment — 13 September 2026

## Scope and verdict

**Verdict: partial pass.** Saltstead's current deterministic core supports a coherent
captaincy proposition: the player chooses a flag and home, prepares a finite ship,
takes faction-specific work into a persistent sea, and returns with consequences that
the career and port systems recognise. The strongest open question is still the most
important player-facing one: the ordinary first pirate operation has not yet been
freshly proved from acquisition through capture and home settlement.

This is a Tier C, read-only assessment of Tier B durable gameplay at local package
version `0.0.72`. The working tree was already materially dirty. No game source,
save, live service, commit or deployment was changed.

The critical journey is:

> fresh guest → choose flag and designated home → complete the paid starter passage
> → acquire a cutter → recruit and victual for the new complement → accept the first
> operation → follow a safe moving-target intercept → produce the required sea outcome
> → return to the correct port and settle it once.

The credible false positive is a suite that proves each rule independently while the
real voyage cannot create the required contact, capture or return. An unrelated prize,
a visit to the right port, an allied final shot, a repeated event, or an injected
mission result must not count.

## Player promises and evidence

| Player-facing promise | Current implementation and evidence | Verdict |
|---|---|---|
| **The opening choice changes the command.** Pirate and Navy starts select one of eight designated homes, set the actual departure, home marker, operation board and saved faction identity. Thirty-three service places share one admission policy, including a symmetric neutral-quay truce. | Inspected `starts.js`, `career.js` and `port-policy.js`. Fresh `npm run verify` passed the two-step opening, all eight safe homes, all 33 port policies, service admission, recovery and truce rules. Fresh browser runs reproduced pirate and Navy entry, the desktop cards, phone-width choice and Spithead's actual first-operation ships. | **Pass for rules, wiring and current static presentation.** |
| **Captaincy turns passage time into preparation and adaptation.** Food and water are finite, count captain/hands/prize crews, consume only during active sea simulation and survive save/reload. Crew allocation affects repair, care and action readiness; damaged or undermanned ships retain a bounded handling floor. Recruitment shows the endurance consequence and uses the same priced victualling transaction as the runtime. | Fresh checks passed fixed-time and frame/gait-equivalent consumption, exclusive labour, no-effect-order rejection, atomic restocking, catch/loot provenance, repair completion/exhaustion and current prize-crew forecasting. Fresh browser runs reproduced the working cabin/desk, exact chandler transaction through Continue and a weakened brig completing a real pilot passage while the captain remained below. | **Pass for deterministic and current integration consequences; feel and interruption rate remain untested.** |
| **A setback changes the affordable plan without deleting play.** Prolonged exhausted stores enter a bounded distress state; the player can reach a safe admitted provisions port, receive subsistence stores and lose one quarter of the current chest. Losing an essential operation subject now fails the attempt explicitly and permits fresh orders. | Fresh captaincy, career-runtime, port-policy and save checks passed the recovery state, admitted-port selection, operation failure and atomic checkpoint rollback. The current live adapter clears voyage state and relocates the ship through the policy-backed recovery path. The historical browser distress test injected `awaiting-assistance`, so it proves the recovery transition, not natural acquisition or warning clarity. | **Pass for recovery mechanics; partial for ordinary setback-to-recovery journey.** |
| **Naval privilege is physical and conditional.** Signals reach only observed, unobstructed ships by period-appropriate methods; one real recipient converges and transfers finite stock alongside. Support cannot attack protected trade, duplicate stores on reload or survive revoked standing. Merchant misconduct persists and can suspend or revoke commission benefits. | Fresh rule checks passed visibility/land/range restrictions, lawful target selection, one active request, bounded transfer, donor conservation, forged-save rejection, truce and misconduct. A fresh controlled browser run committed nondefault recipient/target choices, observed no instant grant, then saw captain stores rise as donor stores fell; protected sinking revoked the commission. Nearby ships and low stores were fixtures, so natural responder frequency remains unproved. | **Pass for causality, conservation and current integration; world frequency and human decision clarity remain open.** |
| **Career progress comes from the promised sea outcome.** Each faction has five ordered operations. Progress is bound to operation and subject identity, committed outcomes, home/destination, provenance, distance, loss and contribution where relevant. Duplicate events do not replay rewards; completed operations grant the same hull access enforced at purchase. | Fresh career checks passed both five-operation careers, outsider rejection, spawn-once behaviour, persistent proof, misconduct and current purchase-hook structure. In the fresh ordinary first-prize run, an ambient Navy vessel boarded instead of the required coaster; the exact-target assertion rejected it and the operation stayed active with no proof or reward. | **Pass at the rules/coordinator boundary; fail for the complete ordinary first-operation journey.** |
| **The campaign grows from first command to regional command, with the Broken Atlas as a separate spine.** Career completion can unlock brig, corvette, frigate and galleon access through increasingly specific operations without manufacturing Atlas relics. | Mission definitions and deterministic completion checks are present for both five-stage careers. No current full-length campaign, capstone return, net-economy comparison across hulls or human pacing trial was run. Later powered eras, persistent neutral rivals and haven politics remain expressly future scope. | **Partial: implemented progression structure, unproved campaign experience.** |

## Most useful connected probe

Run the existing `live:v2-prize` journey unchanged against the ordinary local build.
It starts as a guest, earns rather than grants the cutter, recruits four hands, buys
the displayed provisions, accepts the actual first operation, follows the live safe
intercept, fights and boards the mission coaster, returns under real voyage costs and
sells it at home. Acceptance requires the exact operation target, a genuine boarding,
an afloat prize and the completed career record after settlement.

The representative setback should remain in the same run: damage, stores and ambient
traffic stay active. If the target is lost or another ship boards first, the run should
retain the failure and show the next legitimate action. The adjacent Navy comparison
is an essential-subject loss: commanded support may help, but if the only quarry is
lost without qualifying contribution the operation must fail clearly and offer fresh
orders rather than remain impossible.

This probe is valuable because it crosses onboarding, route safety, moving-world
information, combat/boarding, prize identity, provisioning, persistence and port
settlement. A shorter state-injected scenario would miss the central uncertainty.

## Material finding and limits

No material deterministic defect was observed in the fresh canonical run. The
material evidence gap remains the complete ordinary first-prize loop. A fresh single
browser run earned its state normally and reached 10.631 m from mission target
`pirate-first-prize:1:port-royal:1:target:0`, but never opened that grapple. Ambient
vessel `esc-1` boarded instead; the target-bound assertion correctly rejected the
attempt. The operation remained active with no proof or reward. This is evidence of
an automation/control failure under live traffic, not proof that a human cannot
complete the manoeuvre, and it is not completion evidence.

The next discriminating evidence is either a human-controlled final approach or a
driver that measures every production alongside condition before matching speed. The
acceptance criterion must remain capture and delivery of the actual coaster. Do not
grant state, weaken boarding geometry or accept an unrelated prize to make the run
green.

Fresh browser checks covered entry, captain controls, controlled delayed supply,
misconduct/distress, chandler persistence, damaged-ship navigation and the failed
first-prize attempt. Static screenshots were inspected. No fresh audio, target-device
performance or human playtest was performed. Fixed-step runs establish
active-simulation consequences, not perceived waiting, comprehension, enjoyment or
campaign balance. The current working tree is uncommitted, so this is evidence for the
inspected local state rather than a release candidate or the public site. Full methods,
fixtures, measurements and lineage are in [`live-report.md`](live-report.md).

## Fresh verification record

- Command: `npm run verify`
- Result: **exit 0**, run once on 13 September 2026.
- Scope: the canonical chain invoked 88 top-level Node verification scripts and then
  the 11-script `verify:v2` suite (99 Node script invocations in total). It covered the
  sea/world systems, routing, boarding, starts, saves and the V2 captaincy, career,
  port, traffic, signal, engagement, structure and voyage-preparation gates.
- Raw output: [`verify.log`](verify.log), 168 lines / 21,310 bytes.
- Fresh browser: four bounded integration drivers passed; the unchanged ordinary
  first-prize driver failed on the unrelated `esc-1` boarding. See
  [`live-report.md`](live-report.md).
- Not run: production build, public deployment, device profiling, human pacing or a
  complete campaign.

## Skill assessment

The skills changed the useful unit of review from “V2 has these features” to “can one
ordinary voyage carry cause and consequence across them?” That immediately separates
strong evidence—finite stores, subject-bound mission proof, policy-backed recovery,
duplicate rejection—from attractive proxies such as a rendered cabin, a marked target
or ten defined operations. They also force the historical first-prize failure to remain
visible rather than being averaged into the otherwise green gate.

This application demonstrates value on Saltstead: it identifies the smallest complete
journey that can validate the game's central promise and names the exact false positives
to reject. It does not establish that the skills save a particular percentage of time or
tokens, generalise across engines, or guarantee game quality. Those claims would require
comparative use on additional projects and human play evidence.
