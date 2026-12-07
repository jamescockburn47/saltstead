# V2 implementation ledger — 12 September 2026

User authorizes the connected captaincy/faction/haven design and requests efficient
implementation with strong visual quality. Existing voyages need no migration;
V2 uses a clean career state. No deployment/commit has been requested.

## Work boundaries

- Root / Astra: integration, captain's rooms and command UI, V2 save boundary,
  overall verification, visual inspection and independent review coordination.
- havens_career / Sol: port policy, designated homes, faction opening, career
  missions/access, chart labels and harbour adapter.
- captain_rules / Sol: supplies, readiness/work, fishing, repair/recovery,
  deterministic research and captain runtime.
- traffic_signals / Sol: varied NPC ships, period signals, finite delayed aid,
  supporting traffic/runtime and checks.

Agents own their listed modules; root owns main.js/save.js/package.json and the
shared integration. Existing unrelated boarding and crew WIP is preserved.
New source files stay <=300 logical lines; current legacy main/ship exceptions
remain while new responsibilities are extracted.

## Acceptance scope

1. New-career faction/home explanation reflects real mechanics and starts all four
   pirate homes and all four naval stations.
2. Pilot sails while captain visits attractive working quarters/hold and uses
   meaningful chart/research/stores/crew/repair/fishing activities.
3. Supplies and readiness affect actual sailing and battle capacity with a recovery
   floor, port restocking, finite catch/supply loot and no offline deterioration.
4. Varied small/large shipping, genuine local naval messages and delayed aid.
5. Faction port admission and neutral truce/approach risks govern actual actions.
6. Career missions provide faction-specific arc and alternative earned hull access.
7. V2 snapshots/checkpoints conserve the new state and do not reset rewards.
8. Canonical verify + build, focused real-browser journeys and inspected screenshots.

## Evidence / progress

- Baseline `npm run verify` passed before changes; output in disposable
  `media/v2-baseline-verify.log`.
- Local main/ship baseline copies retained in media for integration comparison.
- Final canonical `npm run verify` passed with all existing gates and ten V2 gates;
  `media/v2-verify-final.log`. Production build passed; `media/v2-build-final.log`.
- `live-v2.mjs`: actual guest/faction/home entry, stores and command pages, physical
  cabin station with E, plus 390px-wide faction/home selection and all seven desk
  pages without horizontal content overflow. Screenshots `media/v2/01` through `11`.
- `live-v2-sea.mjs`: fresh Spithead command spawns actual protected/threat ships;
  signalling grants no instant stores; the moving donor transfers and loses finite
  stock; merchant sinking revokes the commission; neutral truce applies; an ordinary
  non-warden player recovers to a safe admitted harbour for a quarter of the chest.
  `media/v2/sea-evidence.json`, `media/v2-sea-final.log`.
- `live-v2-economy.mjs`: real home chandler action charges the integer quote exactly
  once and persists the full lockers and chest through Continue. The test puts in
  before buying so live consumption cannot race the snapshot comparison.
- `live-navigation.mjs`: complete Florida and Havana main-loop passages and a
  weakened brig voyage with the captain below and desk open; manual helm is handed
  over on opening the desk. Arrival stops the ship; unsafe land routing is refused.
  `media/navigation-runtime.json`, `media/v2-navigation-final.log`.
- Focused career checks cover all 40 station/operation launch combinations. Naval
  mission spawning at Spithead was corrected against the actual scaled Channel,
  retaining real water and coastline clearance checks.

## Visual verdict and review

Inspected the rendered faction/home screens, parchment stores/command pages, actual
companionway, cabin and hold, and phone-width opening/desk. Verdict: **pass for V2**.
Faction duties/costs are readable on opaque cards; cabin oak, teal joinery and warm
light read coherently; the physical chart and furniture are visible at captain eye
height; working stations are reachable; desk text and actions fit at 1600px and
390px. The narrow navigation strip scrolls to all seven pages. No external art is
used. The frosted stern panes are procedural glazing, not a view through the hull.

Independent Sol reviews examined the captain/save integration, career/port paths
and traffic/signalling/combat paths. Material fixes included manual-helm handoff,
nonthrowing save validation, stale mission intent/contact retirement, actual escort
loss, neutral truce in combat, finite donor persistence and exact restock pricing.
The browser pass additionally caught the HUD's inherited non-clickable styling on
the new launcher and its overlap with the starter guide; both were corrected.

## Deliberate boundaries

- V2 fresh edition, no V1 migration. No commit, push or deployment performed.
- Existing unrelated boarding/crew work was retained in the shared checkout.
- No multiplayer, later powered eras, courier network or simulated haven political
  economy. Five executable operations per faction form this sailing-era campaign;
  the separate Broken Atlas stays available.
- Distress passage is an explicit recovery transition. A penniless crew can recover;
  there is no unimplemented future-earnings debt promise.
- Balance has focused automated/browser scenarios, not a full-length human campaign
  playthrough. The production bundle still emits the existing size advisory from
  the procedural world/data bundle; build completion is unaffected.
