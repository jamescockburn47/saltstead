# The living sea and the captain's career

Living design, updated 12 September 2026. Saltstead V2 now implements varied
traffic profiles, recoverable captaincy, distinct faction careers, physical signals,
misconduct, five operations per faction and career-equivalent hull access. See
[V2 playable scope and evidence](V2.md) for the authoritative implemented boundary.
This document also retains longer-term traffic, surrender, regional consequence
and engine-era proposals; their timing and balance figures remain trial targets.

[Flags, duties and the first choice](FLAGS-AND-SIGNALS.md) describes the implemented
faction choice and physical message-delivery rules, then identifies possible extensions.

## 1. The central dynamic

**A setback changes the voyage you can afford; it does not end your ability to
play.** A battered brig can still reach shelter, overpower a small pirate boat,
intercept a laden coaster or fish while the carpenter restores enough canvas.
Its former quarry may now be too dangerous. The decision becomes which smaller
success will put the original expedition back within reach.

The living sea supplies both sides of that choice: vulnerable shipping, dangerous
predators, friendly assistance, useful cargo and routes with different exposure.
The cabin makes these relationships legible and lets the captain plan around them.
The game should produce stories such as 'we took a water carrier to save the crew'
or 'we held off the raider until the squadron arrived'.

Three connected timescales:

| Scale | Repeated decision | Payoff |
|---|---|---|
| Encounter, roughly 1–4 minutes | Chase, intercept, hail, fight, surrender terms, transfer or escape | Supplies, intelligence, prize, rescue or survival. |
| Voyage, roughly 10–20 minutes | Choose objective, load, route and return plan; adapt aboard | Return with more capability or a useful discovery, after costs. |
| Career, many sessions | Choose hull, reputation, region and expedition ambition | A recognisable captain with a home, crew history, larger reach and completed adventures. |

Quiet passages remain possible. The open sea must not become a continuous sequence
of mandatory attacks. Watching, researching, coastal work and trading remain valid.

## 2. Ships need roles AND sizes

V2 retains five broad traffic allegiances—trader, indiaman, navy, raider and
derelict—but `traffic-profile.js` now gives them distinct hulls, rigs, crews, guns,
stores and sailing behaviour. Further separation of **job**, **load** and scheduled
route remains an extension; simply raising the per-cell spawn ceiling would add repetition.
The table mixes current V2 profiles with larger future traffic families.

| Family | Hull range | What it adds |
|---|---|---|
| Fishing boats and coastal carriers | Sloop/cutter/schooner | Small catches, food and local cargo; modest prey, friendly trade and recognisable coastal life. |
| Laden traders and water/food carriers | Cutter through brig | Useful stores rather than just purses; a heavily laden vessel may be catchable by a damaged larger ship. |
| Ocean traders and Indiamen | Brig through galleon-sized merchant variants | Valuable mixed cargo, longer routes, stronger crews; armed merchants where the silhouette shows guns. |
| Pirate boats | Sloop/cutter | Lawful early navy quarry and opportunistic coastal threats; vulnerable to a larger ship even when it is worn down. |
| Sea raiders | Schooner/brig/corvette | Mid-career opponents that chase trade, choose fights and carry stolen supplies. |
| Pirate flagships | Frigate/galleon | Named rivals, guarded prizes and late expedition objectives; scarce, signposted threats. |
| Naval patrols and squadrons | Cutter through frigate | Local protection, convoy escorts and delayed reinforcement of appropriate strength. |
| Naval supply ships | Merchant hulls with service colours | Moving sources of limited replenishment; valuable pirate targets when exposed. |
| Damaged stragglers and derelicts | Any eligible hull | Opportunistic rescue or salvage, with finite contents and clear occupied/abandoned status. |

Size is not a guarantee of outcome. A small fast boat may escape a crippled frigate;
interception across a channel, favourable wind, a laden target or an anchored
quarry provides the opening. Weakness does not cause prey to stop or surrender
automatically. Assess both relative firepower and the ability to bring it to bear.

Lookout/spyglass information: visible hull and rig, colours, gun ports, load line,
damage, apparent crew activity and observed behaviour. Reports such as 'small
pirate cutter; little canvas; two guns seen' guide a decision without exposing an
omniscient combat percentage. Cargo reports are estimates until hailed, inspected
with consent, or captured. One hull definition governs drawing, guns and handling.

## 3. Traffic makes geography matter

Concentrate coasters and fishing boats around ports and banks, ocean trade on
routes, escorts around valuable convoys and pirates near interceptable passages.
Remote waters have fewer ships and less dependable assistance. The chart records
observed traffic and published routes; it does not show every ship through fog.

Early home waters provide small opportunities for both flags. Large ships do not
replace small shipping when the player upgrades. Late-game danger comes from
chosen routes, valuable objectives, regional hostility and named rivals; progression
does not turn every fishing boat into an appropriately levelled enemy.

Bounded local consequences make choices visible: repeated raids on a corridor
increase escorts or cause the next departure to take a different route; a successful
naval patrol opens a temporary safer passage and a supply opportunity. Announce
these changes in port reports. They expire or can be countered, and never remove
every low-risk route. Full world trade simulation and territory administration are
unnecessary for this effect.

Represent distant traffic as scheduled route records; instantiate hulls near play.
An engaged, hailed or dispatched ship retains identity, damage, stock and destination
across streaming. Passing a cell boundary cannot refill its hold or duplicate it.
Increased traffic needs performance and encounter-gait measurements: friendly
coasters should not hold an entire passage at close-action speed. Preserve safe
relative speed near actual close contacts while allowing normal distant travel.

## 4. Two flags, two ways to solve the same problem

| Situation | Pirate captain | Royal Navy captain |
|---|---|---|
| Supplies low | Buy, fish, salvage, bargain or seize vulnerable shipping. | Buy, fish, salvage, take pirate stores, or request replenishment. |
| Strong enemy approaching | Evade, exploit shoals, ambush, discard valuables or fight. | The same seamanship options, plus signal support and choose where to hold until it arrives. |
| Valuable merchant sighted | Pursue profit against escort risk and future attention. | Protect, hail or trade; raid only by choosing a serious breach of commission. |
| Small pirate sighted | Rival, potential victim or a fight best avoided. | Legitimate small quarry, useful supplies and service credit. |
| Long expedition | Stock heavily, use havens and uncertain opportunities. | Arrange a rendezvous, stay within support reach or accept reduced support beyond it. |
| Return to port | Fence prizes, bank proceeds and manage pursuit. | Account for service and prizes, replenish and build standing. |

Pirates keep flexibility and the existing stronger personal earnings/speed identity
as a starting point for tuning. Naval support is access to people, ships and stores;
it is not a second loot multiplier. Mission rewards are earned by actions at sea
and settled at port, preserving the game's income rule.

Track naval **standing**, enemy **attention**, and individual **misconduct incidents**
separately. Winning a lawful fight can improve standing and attract pirate revenge.
Letting hostile attention cool cannot erase an attack on a protected merchant.
Pirate standing at havens can come later; do not build a universal reputation web
before the two primary careers work.

## 5. Naval aid takes time and has a physical journey

The rocket shortcut is retired. G now opens sailing-era requests using observed
contacts: flags by day, lanterns by night and a blank gun when visibility defeats
the visual methods. A request does not create a responder. Eligible ships must
acknowledge, sail to the player and transfer finite stores physically alongside.

Expose **combat assistance** and **supply assistance** as separate signal/hail
requests. A supply request requires no hostile target. Show who answered, their
task, the rendezvous and an estimated arrival range. 'No answer here' is valid;
an available naval network gives access, not universal instantaneous rescue.
Early navy waters must have reliable responders within a useful sailing distance.

For combat support, a patrol that actually received the request sails in; the captain can
retreat towards it, keep an enemy occupied or abandon the engagement. It considers
the lawful target and its own safety. The patrol departs after the task; repeated
signals cannot accumulate a permanent free fleet. Rewards account for the player's
actual contribution and mission outcome rather than the final shot alone.

For supplies, a friendly naval vessel can offer a service allotment; a merchant
can sell or voluntarily share surplus under the navy's standing. A signal is not
permission to seize cargo. The offer identifies quantity, price or allowance and
the donor's reserve. The captain accepts it, then sails to a safe rendezvous or
waits for the responder. Both ships slow and remain alongside for a short transfer;
a visible longboat can carry the final leg. Rough conditions or combat delay it.

Initial local tuning target: an answered request creates roughly 1–3 minutes of
meaningful waiting/sailing, not a compulsory fixed timer. Distance, wind, damage
and hazards determine actual travel. A ship already alongside needs only transfer
time. Distant support can take longer; show that before relying on it. Acknowledged
support must not despawn because the captain changes cells or opens the cabin.

V2 permits one active signal request in total and persists its recipient, method,
phase and partial transfer ledger. Lost donors release the request;
interrupted transfers retain only goods actually received. Debit donor and credit
recipient together. Neither repeated hails nor reloads refill allowances.

Ordinary navy allotments cover a bounded operational need, not a profitable
stockpile. Service supplies cannot be sold, turned into saleable surplus by a
catch conversion, or farmed through friendly captures. Paid surplus has its ordinary
trade cost. Severe misconduct suspends preferential aid; baseline distress recovery
remains available to prevent a dead end. Supply ships may defend themselves.

## 6. Merchant attacks and the cost of breaking commission

Protected traders and Indiamen remain outside ordinary naval boarding. Cannon,
ramming and coercive seizure are nevertheless accounted as misconduct when they
occur; the simulation records actual damage, seizure and sinking so those routes
cannot bypass the commission ledger. A dedicated turn-coat interaction remains future scope.

A protected-damage incident costs 3 misconduct points; coercive seizure costs 6;
sinking protected trade costs 10. Four accumulated points suspend preferential aid,
while 10 revoke the commission and naval admission. Restitution
and a full turn-coat career remain future extensions. These are fictional game rules,
not assertions about historical naval law.

Severity uses deterministic observed acts and encounter identity. Repeated physics
contacts within one collision are one incident, not dozens. A sunk victim still
leaves a persistent incident; killing witnesses is not a way to retain service
benefits. Defensive fire against an established attacker is distinct from unprovoked
aggression. Uncertain identification allows a hail or disengagement, not a free
piracy verdict based solely on a small hull, suspicious cargo or current hostility.

Pending support checks standing again before attack/transfer. Allied escorts do
not obey unlawful target changes. Normal port access for survival/restitution,
crew, charts and already-earned discoveries remain; career consequences must not
silently delete the save. Repairing relations should require a legible course of
action, not repeated payment of a trivial fine from merchant profits.

## 7. The career arc

| Stage | Player's changing ambition | Pirate path | Navy path | What the ship gains |
|---|---|---|---|---|
| First command | Learn one home coast and return with a success. | Bring an afloat coastal prize home. | Sail at least 600 m through hostile contact and bring the protected merchant into harbour without loss. | Career access to the brig. |
| Independent captain | Choose useful sea action and recover its people or stores. | Capture and deliver 4 stores from the assigned supply trader. | Materially help defeat the lawful pirate and rescue at least 2 people from danger. | Career access to the corvette. |
| Expedition captain | Work beyond easy support. | Bring home an afloat brig/Indiaman prize captured at least 1,200 m offshore. | Resolve commissioned research, sail 2,500 m and receive a physical mission-responder transfer. | Career access to the frigate. |
| Established command | Coordinate several ships under pressure. | Capture and deliver 12 assigned stores home after hostile contact and at least 1,200 m sailed. | Bring both convoy ships in without loss after contact and materially defeat a mission attacker. | Standing, gold and a larger operating problem. |
| Master of a region | Complete a demanding named operation. | Capture the named naval flagship afloat and bring it home. | Defeat the named flagship and at least 3 mission hostiles, then return rescued crew and the protected ship without loss. | Career access to the galleon. |
| Beyond the chart | Finish major discoveries and choose new ambitions. | Remote treasure expeditions, rival captains, eventual engine-era raiding. | Distant exploration, major sea operations, eventual engine-era command. | Wider reach and different operating constraints, rather than endlessly larger numbers. |

The opening stores report teaches supply endurance without immediate starvation.
The first Navy operation teaches escort survival; the later relief cruise requires
an actual delayed answer and physical transfer. The pirate introduction includes
a viable modest target. First larger-hull purchase
shows crew requirements and a departure-load budget alongside the purchase price.
Takeovers apply the same capacity and crew rules; a prize is not a free fully ready
upgrade. Offer keeping the smaller hull for a cheaper/shallow-water expedition.

The **Broken Atlas** remains the shared adventure spine: regional clues lead to
expeditions, real actions earn proofs, and its finale provides a clear achievement.
Research enriches approaches; it cannot manufacture proofs. The Atlas still gates
hulls through its own proofs. V2 also implements an equivalent career route:
distinct completed operations unlock brig, corvette, frigate and galleon access
without inventing Atlas seals or relics. Gold and readiness costs remain, and
repeating a weak target cannot satisfy distinct career milestones.

A completed campaign offers a captain's record and a choice to continue, rather
than deleting the ship or forcing prestige resets. Ship loss retains the existing
checkpoint/wreck boundaries; outside checkpoint rollback, it should not erase a
career's earned access and knowledge. Economic growth buys options and operating
costs, while repeat weak prey remains safe but relatively unprofitable for a large
crew. Give a successful player somewhere to arrive, not only another price increase.

The original steam/diesel/interceptor ambition remains the future era extension.
Steam trades wind dependence for coal and tenders; diesel extends independent
cruising but needs fuel/engineering; interception trades endurance and carrying
capacity for speed. Old hulls retain cheap operations, shallow draft or cargo roles.
Do not build those eras before one complete sailing-era career is enjoyable.

## 8. Implemented base and expansion tests

V2 implements the representative sea with coasters, supply traders, cutters,
raider brigs, patrols, convoys and replenishment donors, coupled to the captaincy
ledger. Misconduct enforcement and alternative career hull access are live.
Surrender terms, a complete outlaw career, wider scheduled traffic consequences
and later eras remain subsequent coherent releases.

One playable experiment, then one evidence-led revision. Use fixed world fixtures
and disposable saves. Record outcomes and inspect the actual play, not just spawn
tables or rendered interiors. Required examples and rejecting counterexamples:

1. A tired, partially damaged brig completes a safe routed leg with the pilot; in
   a separate fixture it intercepts and defeats a weaker pirate boat. The same brig
   cannot catch a healthy fast cutter in an unfavourable stern chase. Recovery
   depends on a sensible choice, not a universal enemy handicap.
2. Both starting factions find a manageable opportunity on a known home-water leg
   within five active minutes. A late-game visit retains small trade. Increased
   traffic neither freezes distant travel in encounter gait nor breaks frame budget.
3. A navy supply request with no enemy present gets an eligible donor, accurate
   status and a real delayed transfer. Combat support arrives from a traversable
   route, cannot attack protected targets and cannot accumulate through signal spam.
4. A moving recipient, rough sea, destroyed donor, interrupted transfer and reload
   preserve stock, request identity and clear next actions. No goods arrive before
   the transfer; duplicate claims and repeated free-supply sales fail.
5. Once misconduct ships: deliberate merchant seizure loses naval privileges even
   if the merchant sinks, the player reloads or the offending input was cannon
   fire. One stray shot and defensive fire take their distinct stated paths.
6. Finishing the Atlas proves its actual encounters. Career alternatives, when
   built, allow coherent non-Atlas progression without giving away its relics.
   A hull upgrade with no supplies, no working crew or no viable objective is not
   evidence that the progression loop works.
7. A prototype career run reaches a clear capstone, with preparation, one adverse
   voyage, recovery and return. Inspect net earnings after supplies/repairs, changes
   in decisions across hulls and the usefulness of naval aid against pirate freedom.
   Reject two careers that play identically except for colours and loot multipliers.

Design is Tier C; implementation is generally Tier B, with Tier A treatment for
destructive save changes. Reuse pure rules and the canonical verification command,
then run the real first-use and recovery journeys and obtain fresh review. Preserve
procedural-only art and bounded local simulation. Detailed tuning of density,
resupply allowances, standing penalties and career length belongs to these trials;
none is established by this document alone.
