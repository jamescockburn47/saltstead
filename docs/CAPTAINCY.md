# Captaincy — a ship worth living aboard

Living design, updated 12 September 2026. The V2 sailing build now includes the
captain's desk and larger-hull interior, finite food/water/repair stores, active-sea
consumption, crew readiness and standing orders, fishing allocation, finite prize
stores, research chains, forecasts, port restocking and distress recovery. See
[V2 playable scope and evidence](V2.md) for the authoritative implemented boundary.
Sections below also retain longer-term room, crew-care and expedition proposals;
where they go beyond V2 they are design targets, not current mechanics.

[The living sea and the captain's career](GAME-ARC.md) extends this design with
varied ship sizes, delayed naval aid, merchant-attack consequences and the full arc.

## 1. The experience

**Choose an expedition, prepare the ship, live aboard during the passage, and
adapt when the sea changes the plan.** The helmsman handles ordinary navigation.
The captain chooses where to go, what to pursue, what to carry and when to turn back.

V2 joins the passage activities through a persistent voyage ledger. A captain can
inspect supplies, drill, fish, research or order repairs while the helmsman holds
the passage. Larger ships buy living space, endurance and guns, but their extra
mouths make smaller hulls cheaper to provision.

A ten-minute passage should offer two or three consequential decisions, several
optional short activities, and stretches of uninterrupted sea. Routine feeding,
watch rotation and basic care happen under standing orders. A captain may spend
the passage on deck, below, or simply watching the horizon.

Example: depart Nassau in a brig bound for a legend site. At the cabin table,
combine a salvaged log and a sighting to identify its approach. Inspect the stores:
enough for the outbound passage, but a return stop is prudent. A squall tears the
rig; the longer ETA consumes the reserve. Assign hands to repairs and slow over
fishing grounds while they work. A passing supply ship offers a tempting shortcut,
but a weakened boarding party may lose more than it gains. Choose a reachable
port, recover and return with the clue still in the journal.

## 2. Implemented V2 base

| Existing source | Build on it |
|---|---|
| `shipyard.js`, `shipframe.js`, `ship.js` | Seven current sailing hulls; walkable hold from brig upwards. Current crew berths: 1/4/8/12/18/26/36, excluding captain. |
| `fishing.js`, `captain-runtime.js`, `main.js` | Regional catches can be assigned once to preserved food or the sale well; the two outcomes cannot be claimed together. |
| `carpenter.js` | Weather opens hold seams; manual caulking stops bounded hull deterioration. |
| `yarns.js`, `gundrill.js`, `watchbill.js` | Morale, practice, rumours and spaced passage events. |
| `reckoning.js`, `survey.js`, chart/navigation modules | Instruments, coastal observations and routed passages. |
| `combat.js`, `helmsman.js`, `helm-pilot.js` | Rig damage affects speed; crew affects current capabilities. Safe routing and stationary handback already have regression checks. |
| `port-voyage.js`, `town.js`, `port-policy.js` | Trade cargo, medical dressings and faction-gated port service. Dressings remain separate from crew readiness. |
| `story.js`, `STORY.md`, save/checkpoint systems | Legend evidence, rewards and complete voyage recovery boundaries. |

V2 supersedes PASSAGE.md's earlier exclusion of provisioning. It retains quiet
passages and delegated care while adding warned, recoverable logistical setbacks.
The larger historical era ladder remains future scope; current play uses the seven
sailing hulls.

## 3. Places aboard and reasons to visit

V2 renders and exposes the core cabin/hold stations and routes their useful actions
through the captain's desk. The table also includes richer cook, sick-bay, trophy
and personal-quarter interactions proposed for later builds.

| Place | Captain's action | Useful result and choice |
|---|---|---|
| Captain's quarters / chart table | Lay outbound and return legs, compare restocking stops, pin a lead | Compare time, supply reserve, known threats and expedition payoff; commit a course through the existing safe router. |
| Writing desk / book chest | Compare logs, charts, rumours and observed conditions | Resolve an actionable lead or identify the observation still needed. Write a sailing instruction and pin its destination. |
| Quartermaster's stores | Inspect food, water and repair stock; choose a packing target | Trade extra endurance against optional cargo, and revise the next port stop. Visible casks and sacks reflect stock bands. |
| Mess / galley | Speak with the cook and crew; allocate a catch or choose a hearty meal | Improve recovery or morale with real food; learn rumours and see who needs rest. Meals are occasional choices. |
| Carpenter's bench / bilge | Inspect damage; prioritise canvas, hull patching or stopping leaks | Spend materials and available labour to restore part of the ship's capability. An optional short repair interaction accelerates the same job. |
| Hammocks / sick bay | Inspect fit, tired and wounded hands; order a recovery watch | Recover working capacity at the cost of spare labour. Ordinary fatigue responds to food and rest; wounds need longer care. |
| Gun deck | Inspect weapons and practise with available hands | Use existing gunnery progression; drill competes with repair and rest rather than demanding constant upkeep. |
| Rail / fishing station | Fish personally or order a fishing party | Convert a slower passage into food or saleable catch; local grounds affect yield. |

The quarters also belong to the player: a berth, lantern, personal log, relic shelf
and captured-chart rack. Visible trophies follow actual discoveries. A short sit,
window view or crew conversation is worthwhile atmosphere without a stat reward.

Small ships expose the same essential voyage information through a chart chest
and supply locker. Sloop/cutter care is largely automatic and generously buffered.
The schooner introduces the full packing forecast; the brig earns a compact cabin,
mess and working hold. Corvette/frigate/galleon progressively separate these into
recognisable rooms, with more specialist activity and richer quarters. Do not fit
a frigate's floor plan into a scaled sloop or make essential information a hull unlock.

Stations use proximity and the existing interaction convention. The chart and crew
shortcuts remain available everywhere. A single ship report links directly to each
decision, so walking is an enjoyable option rather than a compulsory inspection lap.

## 4. Research is a small investigation

Research uses things collected at sea and purchased or heard at ports. Each note
retains its origin; rumours remain rumours until observations support them.
The desk offers a concrete question, two or three relevant pieces of evidence,
and a result that changes what the captain can attempt. Typical interactions take
20–60 seconds and can be left and resumed without losing the selected evidence.

- **Legend approach:** compare a wreck log describing a night appearance with a
  sighting at a known cape. Mark a search area and the observed condition to try.
  Visiting or researching never awards the legend's completion proof.
- **Supply expedition:** combine a fishing observation with the planned route.
  Mark a useful fishing stop and compare its detour against buying food at port.
- **Prize intelligence:** match captured sailing orders to an encountered ship or
  a seeded convoy window. Reveal a location/window only when the encounter system
  can stage it; an expired order becomes an old lead, not a guaranteed spawn.
- **Navigation:** compare the chip log, a fix and the chart to identify actual
  drift, then inspect a course alternative costed against the live sailing model.

Wrong combinations explain the missing connection and consume no unique clue.
Already resolved combinations do not farm XP, gold or buffs. Findings supply
information and options; no idle research timer or generic '+5% navigation' tree.
Seeded facts must come from the encounter/world state the player actually meets.
Authored templates and deterministic rules are sufficient; no model service needed.

## 5. Provisions and the voyage plan

The finite store ledger, active-sea clock, forecasts, fixed capacities and atomic
restocking are implemented. Optional conversion between expedition stock and trade
space, regional prices and specialist stock remain tuning or future scope below.

Track **food portions, fresh-water measures and repair stores**. Preserve current
medical dressings for captain healing; crew recovery must not silently spend them.
Express food and water primarily as endurance for the current complement: 'food
18 minutes; water 24; arrival 12–15; reserve 3–6'. These are active play estimates,
not geographical days. An expanded view shows quantities and the assumptions.

V2 uses one active sea-simulation clock, independent of the sun cycle, passage event
bells and open-ocean gait. Consume while actively at sea, including fishing and
anchoring. Solo pause, hidden-tab suspension, shore/boarding scenes and offline
time accrue nothing. Opening a chart or walking below keeps the voyage running.
The clock and suspension rule are explicit rather than relying on browser frame
throttling. Fixed-step accumulation preserves fractional consumption on save.

Initial balance target: a standard load supports 30–40 minutes with the hull's full
crew, enough for several short legs or an expedition with a useful reserve. Each
person consumes the same base amount: captain, flagship hands and prize crews are
counted once. Rescued/recruited hands change the forecast immediately. Capacity
belongs to the hull; extra crew does not conjure food or water.

Routine portions are automatic. The quartermaster proposes 'next leg + reserve',
'return voyage' or 'full stores', with price and capacity shown before purchase.
Baseline supply space is separate from the existing trade allowance. Additional
expedition stock may occupy optional trade space at an explicit conversion; it
cannot displace reserved commission freight. One transaction validates the whole
packing change, funds and capacity before spending anything.

The table compares reachable restocking ports using the safe routed distance and
condition-adjusted travel time, including wind, gait and fleet pace. Distinguish
an estimate from a route that cannot be found. Show remaining endurance after each
leg, plus a margin for detours or combat. A shorter route can be a worse choice if
the port cannot supply the required repair service. Basic food and water remain
available at admitted service ports; [port access](HAVENS-AND-PORTS.md) excludes
hostile destinations and distinguishes neutral approach risk. Regional bargains
and specialist stock can vary. No speculative stock-out should invalidate the
only recovery destination.

Recalculate after meaningful changes: casualties, recruits, prizes, repairs, route
changes or altered weather. Warn when the arrival reserve crosses a band, not on
every frame. The captain chooses deviations; an officer never sells cargo, spends
gold, raids a contact or changes the destination without the relevant order.

## 6. Weak crews and damaged ships change the sailing

Maintain headcount separately from readiness: fit, tired and wounded hands.
Keep existing morale and experience distinct. Discontent is not an injury and an
experienced sailor does not forget seamanship after missing supper.

Standing orders: **balanced passage**, **make repairs**, **recover the crew**, or
**prepare for action**. Auto-assign labour within the selected priority, reserving
the minimum sailing watch first. A helmsman cannot also be counted as a fisherman,
gunner and resting hand. Small crews may have no spare party; the captain can still
fish personally while the helmsman sails, or heave to and work with the crew.

| Condition | Observable effect | Captain's useful response |
|---|---|---|
| Torn rig | Reduced drive; poor progress to windward | Repair canvas, choose a reaching leg or a nearer yard. |
| Leaking hull | Hands occupied with pumps/patching; fewer available for other work | Stop the leak, reduce demands, use a sheltered course. Preserve existing bounded seam wear and combat wreck rules. |
| Thin or exhausted watch | Slower sail changes and tacks, less spare labour and slower reload | Rest, recruit, abandon an optional job, or accept a longer passage. |
| Wounded crew | Fewer fit hands; boarding becomes unattractive | Recovery watch and port care; avoid another fight. |
| Low supplies | Short rations slow recovery; sustained shortage lowers readiness | Divert, fish for food, obtain water or seek assistance. |

Make difficulty readable through response times, animation and the ship report.
Do not add random helm mistakes. The pilot must retain coastline clearance,
collision protection and stationary handback under every condition. Apply one
bounded readiness contribution to handling, rather than stacking fatigue, hunger
and morale speed penalties onto an uncontrolled exponential slowdown.

Initial shortage curve: low stores warn without a penalty; rationing buys time
with reduced recovery; empty stores gradually reduce readiness to a floor. Water
shortage is the more urgent case. Provisioning alone neither kills crew nor sinks
the ship. Returning to normal portions stops deterioration promptly and restores
ordinary fatigue over a bounded recovery watch; wounds remain separate.

An unattended shortage ultimately enters a recorded distress state and suspends
further logistical deterioration. The solo voyage pauses at that boundary with
recovery choices; an active captain can resume, sail on or choose smaller prey.
Weakness retains a handling floor rather than forcing a tow or banning combat.
This is not sanctuary from an already-active combat encounter.
Ordinary logistics must not turn a missed warning into irreversible unattended loss.

## 7. Fishing, raiding and getting out of trouble

**Fishing buys time, not every resource.** A catch can feed the crew, be preserved
into food stock, or be retained for sale. Those outcomes are mutually exclusive.
The existing timing interaction gives better personal catches; a delegated party
offers slower, steady yields while conditions permit. A large crew needs grounds
and a fishing party, not thirty-six repeated button presses. Show whether net food
gain exceeds consumption. Fishing cannot replenish fresh water or repair stores.

**Supply raids are an alternative objective.** After a successful boarding, choose
useful stores within hold capacity as part of that prize's finite loot allocation.
Surrendered provisions can be a later encounter outcome if intimidation is built.
The black flag can target merchants. King's Colours have small pirate boats,
salvage, purchase and delayed friendly replenishment. Deliberately attacking
protected merchants records misconduct, reduces standing and can suspend or revoke
a naval commission; ordinary protected boarding remains restricted. A tired larger
ship can still beat a weaker quarry, but gets no artificial combat advantage
because it needs dinner. Target selection and interception make the difference.

**Water and materials have their own doors.** Ports reliably refill water and sell
repair stock. Later, authored/charted watering anchorages and eligible salvage can
provide alternatives. Rain collection is an optional windfall, never a recovery
plan that depends on a lucky weather roll. No universal shore-foraging menu.

**Guaranteed escape from a logistical dead end:** distress assistance offers a
return to a reachable admitted service port and a subsistence refill. It takes one
quarter of the current chest; a penniless crew can still use it without a forced
battle. It yields no saleable stock, research reward,
commission mileage or legend progress. Severe combat damage and wreck costs retain
their own existing rules. This assistance path must work without a functioning rig
or available NPC encounter. Exact economic cost is a playtest tuning decision.

## 8. Implemented slice and extensions

**Implemented V2 slice:** the captain's desk, working stores, food and water
accounting, route forecasts, research, standing crew orders, edible/delegated
fishing, faction-aware restocking, finite supply loot, bounded repair work and
distress recovery all persist with the voyage. Smaller hulls receive the same
essential controls through the desk; larger hulls add navigable interior space.

**P1, richer ship life:** distinct larger-hull rooms, cook/carpenter conversations,
visual stock bands, care animations, more research chains, watering anchorages,
personal quarters and collection displays. Avoid decorating empty stations before
the underlying decision earns its place.

**P2:** engine-era fuel and engineering, detailed per-prize stores, negotiated
surrender, additional officer personalities and multiplayer division of work.
No multiplayer pause assumptions carry forward automatically. Wages, diseases,
perishable-item inventories and crafting trees need a separate value case.

## 9. Proof and expansion criteria

The implemented slice is Tier B durable gameplay. Pure voyage accounting and crew
capability remain separate from rendering and I/O, and the canonical V2 verification
is recorded in [V2 playable scope and evidence](V2.md). Further room or economy
work should preserve those boundaries and receive risk-proportionate review.

Hardest assumption: logistics makes a passage more interesting without turning it
into repetitive maintenance or making a damaged ship impossible to recover.
Trial budget: one thin playable experiment and one evidence-led tuning revision.
Use a brig, a fixed route, one damaged-rig fixture and one research lead before
expanding the room set. Keep the trial on disposable saves.

Acceptance evidence:

1. A prepared 10–15-minute fixture finishes under the pilot without feeding clicks
   or a mandatory station visit. Two or three optional decisions alter destination,
   reserve or readiness. Inspect the played passage, not just its event count.
2. The same fixture with rig damage lengthens actual passage time and changes the
   reserve forecast. Fishing, diversion and a supply raid have distinct costs; a
   second raid is not required to rescue a crew weakened by the first.
3. Zero food, zero water, no gold, weak crew and disabled rig still reach the stated
   assistance outcome. Restocking ends deterioration; fishing alone fails the water
   deficit check. No compounded penalties erase the recovery path.
4. Research points to a real actionable condition/location. Unrelated clues, expired
   intelligence and a mere visit cannot produce a valid completion proof.
5. Equivalent simulation time consumes equivalent stores across gait, frame rate
   and save/reload boundaries. Hidden/offline and paused scenes consume none. A
   chart session consumes correctly. Crew transfers neither duplicate nor erase mouths.
6. Spending, catches and raid stores conserve quantities. Eating and selling the
   same catch fails. Packing cannot spend twice or consume protected freight.
7. Full saves and inn checkpoints carry stores, readiness, work and evidence;
   reload cannot refill supplies or restart a loot reward. Legacy numeric fish sale
   value stays sale value; it must not be guessed into edible portions. Missing new
   fields get a one-time persisted baseline, never a recurring refill.
8. The real guest → hull → route → cabin → alarm → deck → port journey works.
   Pilot safety/arrival checks still pass with the weakest watch. Entering a cabin
   is not the paused shore/boarding mode. Existing below-decks rendering hides the
   ocean: stern windows require an explicit rendering solution and visual inspection.

Reject an attractive cabin with unrelated buttons, an accurate ledger requiring
feeding every minute, and a working forecast that ignores actual damage. Record a
brief playtest verdict on decision clarity, interruption frequency, variety and
recovery time. Initial target: at most one non-emergency pushed interruption per
two minutes, and distress assistance selectable within thirty seconds of its alert.
These are tuning targets; the recovery and conservation checks are release criteria.
