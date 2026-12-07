# Navigation repair — September 2026

The old router could label land as a sea course. It ignored 300 metres at the
departure and 600 at the destination, tested grid centres rather than actual
coastline intersections, accepted unchecked diagonal/snap connections and returned
an unsafe straight line when its search failed. A short Havana regression crosses
about 158 metres of land. The helmsman compounded this by skipping corners within
250 metres and disabling the land watch on harbour departures. Handing back with
`trim = 0` also left the sails driving.

## Current behaviour

- `sea-clearance.js` checks complete segments against the decoded Earth coastline,
  with exact edge distance in world coordinates and a spatial broad phase. A
  zero-length land segment is invalid. No route endpoint metres are ignored.
- `searoute.js` uses 22.2-metre coastal cells and larger offshore strides. The
  bounded weighted search favours a usable route over a shortest-path guarantee.
  `ocean-route.js` supplies a two-degree ocean grid for long voyages; both search
  levels validate every edge and the final smoothed path against the same coast.
- Lane interiors and their on/off ramps are routed and checked, not trusted merely
  because they are authored. Directional time costs still compare lanes with the
  sea route. A failed search returns null, preserving the existing course with an
  explanatory message rather than inventing a line through land.
- Land clicks are refused. Nearshore water clicks resolve to a safe roadstead,
  and that actual endpoint is shown on the chart. A vessel already close to shore
  gets a short coastline-free outward connection before normal clearance resumes.
- Hull draft determines 12/16/24/32-metre route clearance. `helm-pilot.js` checks
  waypoint shortcuts and final arrival, uses the existing crew sweeps/tow mechanics
  for confined turns and replans from the ship's actual position after drift.
- The final motion guard checks the rendered hull through translation and rotation
  against terrain and harbour solids, including traffic, current and breaker
  displacement. Grounding starts automatic crew recovery along a proved escape.
- Ordinary chart marks and hard handback still hold position. Named port arrivals
  continue through the physical berth and castoff flow in [HARBOURS.md](HARBOURS.md).

## Evidence

Canonical `npm run verify` includes `verify-navigation-routing` and
`verify-helm-pilot`. The route checks compare the coast index with a full edge scan,
sample every returned segment independently, cover all 20 directed journeys among
the five walkable towns, validate deeper hull clearance, and include the old unsafe
Havana hop and inland fallback as counterexamples. Closed-loop tests sail a sloop
and galleon around a constrained peninsula and a complete adverse-wind Florida
passage, including drift replanning and a false-arrival regression.

`npm run live:navigation -- http://127.0.0.1:5199` boots through guest entry and runs
the actual main game loop for the entire Florida voyage and a Havana departure.
It also checks stale-route repair, inland refusal, arrival/handback holds and T
release. Rendering and unrelated encounters are disabled during accelerated
sampling; the storm clock is fixed to isolate navigation. Ship physics, gusts,
currents, pilot control and grounding remain active. Results are written to
`media/navigation-runtime.json`. `npm run live:harbour -- <URL>` adds actual
berthing, mooring holds, crew recovery and casting off.

These checks establish the tested passages, not global optimality or a guarantee
that every arbitrarily narrow waterway fits every hull. Unreachable or too narrow
passages are refused safely. This change is local and has not been deployed.
