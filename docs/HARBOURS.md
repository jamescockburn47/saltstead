# Harbour arrivals and getting free

Requested by James on 13 September 2026 after the Batavia screenshot showed a
sloop inside the waterfront. This is a local gameplay change; it has not been
deployed. The earlier demonstration film remains evidence of the earlier build.

## What the player does

- Sail towards an admitted port. The crew reduce speed, bring the ship alongside
  and make her fast. Selecting the port on the chart also leads into this arrival.
- Press **E** in the anchorage to ask for a port call. Outside the immediate
  approach, the helmsman first follows a checked sea route to the entrance.
- When moored, **E** opens the port services. **T**, **Q**, or the **Cast off**
  button sends the crew out with the lines. A new chart course also casts off.
- **T** takes over an unfinished approach; **C** cancels it. Grounding recovery
  is a separate safety action and needs no keypress.
- When a ship grounds or meets the waterfront, the crew automatically back or
  kedge it towards proved clear water before turning. An unfit crew still has
  the captain's effort. There is no requirement to discover or hold the O key.

Small ships fit beside more jetties. Where the real waterfront cannot take a
larger hull's draft and width, it uses an explicitly named outer mooring, with a
visible buoy and lines. This preserves the hull and depth rules. The port panel
opens after the ship reaches its berth, rather than granting services anywhere
inside the anchorage radius. Faction admission rules still apply.

## What changed underneath

Previously the quay and jetty were scenery. Grounding sampled the bow and centre,
manual recovery moved slowly and turned the hull while pushing, and the rendered
ship was wider than its collision capsule. Batavia's nominal anchorage also
overlapped its beacon. Those were distinct faults.

`harbourLayout` remains the source of waterfront geometry. `harbour-physics`
checks the drawn quay lip, jetty and beacon against the whole swept hull, including
rotation. `hullDimensions` now gives rendering and ship collision the same hull.
Boarding separation was updated to use those collision dimensions as well.

`harbour-water` caches layouts and reads precomputed depth-safe berths. An entry must meet the
existing chart planner's clearance, and its complete connector to the berth must
pass the same hull checks, including the full castoff turn. There are no coastline grace metres or direct-line
fallbacks after an unsafe sea route.

`npm run generate:harbour` produces `harbour-berths.js` from the procedural world
and hull definitions; the canonical gate regenerates and compares the exact
bytes. Generation happens outside gameplay. The local planner tries simple
connectors to all available berths before one bounded search, capped at 512
collision checks. It never blocks a frame with an exhaustive berth search.

`harbour-manoeuvre` plans checked local translations and turns. `crew-recovery`
proves a bounded escape using the overlap with each solid and the ground at the
start of that recovery. Contact may vary inside that initial envelope, but may
never exceed it; a component that began clear must stay clear. The endpoint must
be fully clear. This is needed for ships already embedded where quay and jetty
meet: demanding a reduction at every frame can trap them at that intersection.
Ordinary movement and recovery from a clear collision boundary retain a zero
overlap allowance. `harbour-pilot` coordinates those actions with the actual main
loop and applies its collision check after traffic, current and breaker forces.
`mooring-lines` draws the made-fast lines and outer buoy. These modules stay under
the project's 300-line source cap.

Recovery searches are bounded. A ship embedded in an arbitrary inland location
with no safe escape within 80 metres stays stopped with a visible explanation
and a retry; it does not teleport through a wall. This is not a claim that every
possible inland placement can be recovered.

## Verification and retained evidence

- `npm run verify` is the canonical gate, now including `verify:harbour`.
- `npm run verify:harbour` checks exact solids, the full 33-port × 7-hull berth
  matrix, route-entry clearance, wrong-hull counterexamples, swept corner and
  bank collisions, recovery plateaux and barriers, continuous movement,
  stationary moorings, restored moorings, castoff and faction refusal.
- `npm run live:harbour -- http://127.0.0.1:5199` uses a fresh guest browser and the
  actual main loop. Scenarios are staged to isolate harbour mechanics; unrelated
  encounters and rendering are disabled during accelerated measurements, then
  the real renderer is restored for screenshots. Results live in `media/harbour/`.
- `npm run live:navigation -- http://127.0.0.1:5199` checks the complete existing
  sea voyage, damaged-ship navigation, safe handback and T release.

Headless production-geometry results: all 231 port/hull combinations have a safe
berth (131 jetty, 39 quay, 61 outer moorings). The runtime fixtures measured
Batavia sloop arrival at 18.7 active seconds, castoff including its seaward turn
at about 27.7 seconds, and recovery from
its old overlapping anchorage at 11.15 seconds with no fit crew. A more severe
quay-centre placement recovers in 21.9 seconds. These are named
fixtures, not universal travel-time guarantees.

The final actual-main browser run passed in
`media/harbour/2026-09-13T09-06-22-976Z/report.json`: sloop automatic arrival
26.65 seconds and castoff 27.65 seconds, a damaged brig arriving from 190 metres
in 135.6 seconds with its captain below, captain-alone quay recovery 21.3 seconds,
old-anchor recovery 10.9 seconds, and a galleon outer mooring and departure.
Recovery stayed inside the initial contact envelope and finished clear. The
browser recorded no page exceptions. Daylight screenshots were inspected:
the sloop is visibly clear beside the jetty with lines attached, the recovered
ship is outside the quay, and the large hull sits offshore in safe water.
These controlled fixtures establish behaviour and framing, not a human verdict
on enjoyment or the complete campaign.

## Reusable development lessons

Test the rendered footprint, not only nominal ship statistics. Test every force
that can displace a hull, not only steering. An escape must accept a flat contact
plateau while refusing a higher obstruction. The planner and live guard must
share one compositional allowance; a decreasing aggregate is insufficient, and
strict per-frame improvement can also trap an already embedded hull. Check
large-world floating-point boundaries: a tiny
remaining slowdown step once failed to advance and looped indefinitely. Preserve
failed live runs and diagnose the exact state before extending a timeout or
changing a success condition. Keep the creator's screenshot as the regression
case, and inspect the resulting picture as well as the geometry verdict. Also
measure work done on the animation thread: correct geometry once hid multi-second
searches. Precomputing the fixed world removed that cost from play.
