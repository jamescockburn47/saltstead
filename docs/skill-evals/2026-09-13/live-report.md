# Saltstead fresh browser evidence — 13 September 2026

## Verdict

Four bounded integration journeys passed on their first run against
`http://127.0.0.1:5199`. The most important connected journey, the ordinary first
pirate prize, **failed its unchanged acceptance criterion on its single permitted
run**. The game correctly refused to count an unrelated boarding as the operation's
target, so the failure is useful evidence rather than a false green result.

No product code was patched and no run was retried. The checks used the project's
installed Puppeteer and the existing local Vite server. The initial 99-check canonical
headless gate had already passed and was not rerun.

## Results

| Driver | Exit | Fresh observation | Fixture and limit |
|---|---:|---|---|
| `live-v2.mjs` | 0 | Fresh pirate start at Port Royal; faction and home screens, stores and career pages, brig companionway/cabin/hold interaction, and all seven desk pages at 390 px passed without page errors or horizontal content overflow. | The brig, eight hands, stopped ship and below-deck positions were injected after ordinary entry to isolate the interior. This does not prove acquisition or sailing feel. |
| `live-v2-sea.mjs` | 0 | Fresh Navy start at Spithead produced the actual first-operation coaster and pirate cutter. Signal selectors committed the chosen corvette and raiding brig. A provisions signal granted nothing instantly; food rose `2 → 16.533`, water `2 → 16.167`, repair `0 → 8`, while donor stock fell. Sinking protected trade revoked the commission. Distress passage relocated the ordinary non-warden player, charged `100 → 75`, supplied subsistence, refused repetition and ended within truce protection. | For signal causality, the check moved to controlled open water, cleared traffic and spawned named nearby vessels. Low stores, the protected merchant and `awaiting-assistance` were injected. It proves the transitions, not natural responder frequency or natural distress acquisition. |
| `live-v2-economy.mjs` | 0 | The home chandler exposed an enabled full-locker action, charged the displayed integer quote once, and preserved the exact gold and stores through reload and Continue. No page errors. | After ordinary entry, gold was set to 500 and stores to zero to isolate purchase and persistence. It does not prove natural affordability. |
| `live-navigation.mjs` | 0 | The real planner, pilot, wind/current, ship physics and grounding completed a Florida route, Havana departure and weakened-brig passage with the captain below. Arrival held position until manual release; an inland course was refused and an impossible stale course stopped at the breakers. The damaged brig retained `speedFactor 0.8625` and `handlingFactor 0.79375`. | Rendering, ambient NPCs and unrelated encounters were disabled. Positions, brig, crew and damage were controlled fixtures. Active simulation reached `t=2082.70`; this is safety/integration evidence, not natural travel pacing or visual feel. |
| `live-v2-prize.mjs` | 1 | Ordinary guest start completed the paid trial at `t=516.31`, earned the cutter, recruited to four hands, paid 22 for provisions leaving 98 gold, accepted the first operation and pursued its real moving coaster. One chain broadside reduced the target to 80% hull / 1% rig. The driver came within 10.631 m but never opened a grapple on that target. An ambient vessel `esc-1` became boardable and boarded instead. The unchanged exact-target assertion failed. | No gold, hull, crew, target condition, damage, progress or outcome was granted. Fixed 50 ms production frames accelerated waiting; rendering was sampled and Vite HMR alone was disabled. The run stopped at `t=910.81` (15.18 active-simulation minutes; about 61 wall seconds). This does not establish human difficulty or pacing. |

## First-prize obstacle

- Active operation: `pirate-first-prize:1:port-royal:1`.
- Required subject: `pirate-first-prize:1:port-royal:1:target:0`, role `target`,
  profile `coaster`, faction/type `trader`.
- Actual boarding subject reported by the production scene: `esc-1`.
- Closest approach to the required coaster: `10.631464025950605 m`.
- Separation when the run stopped: `20.66502477128833 m`.
- Player at stop: cutter, 50.5% hull, 29.35% rig, four hands with 0.63 wounded,
  13.43 food and 16.79 water; no distress state.
- Mission state: still `active`; `resolved` and `proofs` empty. The target remained
  afloat and its identity was preserved.

The screenshot labelled `14-grapples.png` is deliberately retained despite its old
driver label: the rendered encounter says “Enemy: Navy marines”, confirming that it
is the unrelated ambient boarding, not the merchant-coaster objective. This is a
demonstrated automation failure under live traffic and a failed connected-journey
verdict. It is not enough to conclude that a human cannot capture the target, and the
operation was not shown to be a dead end.

The next discriminating test remains a human-controlled final approach or a separately
authorised driver revision that measures every production alongside condition while
excluding no ordinary consequence. The completion requirement should remain the exact
coaster's capture and home delivery.

## Actual-output inspection

Fresh screenshots were inspected at their delivered 1600×1000, 1440×900 and 390×844
viewports. The faction cards communicate the two duties and costs; the cabin has a
coherent procedural wood/teal identity and visible chart-table interaction; stores and
career pages retain readable hierarchy; the signal book shows recipient, target and
disabled reason legibly on desktop and phone without covering its own actions. The
first-prize obstacle view clearly distinguishes the Navy boarding party from the
merchant objective. These images establish static hierarchy and identity only. They
do not establish animation quality, audio, input feel, comprehension by a new player
or acceptable waiting.

## Driver lineage

The assessment copies live under `docs/skill-evals/2026-09-13/live/`. A normalized
comparison (CRLF/LF ignored) confirmed that each differs from its source only by the
fresh output directory; `live-v2-economy.mjs` and `prize-play-driver.mjs` are byte
identical. Assertions, inputs, fixtures, timing and acceptance criteria were unchanged.

| Source | Source SHA-256 | Assessment copy SHA-256 |
|---|---|---|
| `scripts/live-v2.mjs` | `A8C77DC68CE6AC97BF196E86A368EE7132F85452F7B7FDD53A934BDF4E0966B8` | `14B4A4C7CD79441CDC7CB73EBE951C7BA5C820DA8703E9501E56F00430F741A5` |
| `scripts/live-v2-sea.mjs` | `712A9630492781164C336E7C4384B95ACFD6FC1CDE3A397619CEA3ED53B0AC3` | `7149141260403D1008C721FBD659075A4EE749CAB14FD79787508177C9C74909` |
| `scripts/live-v2-economy.mjs` | `A73F9B6D51D82BE8E07A63F9AD948B3D9E34C66EDC53AED0C2CDEC2013832922` | `A73F9B6D51D82BE8E07A63F9AD948B3D9E34C66EDC53AED0C2CDEC2013832922` |
| `scripts/live-navigation.mjs` | `F28DAF1CC91766457E032305D830F7793BE20B03E0A42A7BF7E2DE0353B04EB7` | `E39389622F52E65DBE594EA1CB722F4093705854D2335CADE8C12AA090D30462` |
| `scripts/live-v2-prize.mjs` | `063EBE52B34CBB2069A6EF4F8544092EA89B78100B49CBC57CED9B91DA467273` | `4644EEC141444B5744634F75E85866A8FBBA14FC6B7686AA399DEE988B18DBA7` |
| `scripts/lib/prize-play-driver.mjs` | `7FCE10EAD2EBEDAB8A350F18AB66A88A4746A0E03892114216A17E8F347FFEEB` | `7FCE10EAD2EBEDAB8A350F18AB66A88A4746A0E03892114216A17E8F347FFEEB` |

## Durable evidence

- Full process logs: `live/live-v2.log`, `live/live-v2-sea.log`,
  `live/live-v2-economy.log`, `live/live-navigation.log` and
  `live/live-v2-prize.log`.
- Entry evidence and ten screenshots: `media/skill-eval-2026-09-13/entry/`.
- Sea/signal evidence and three screenshots: `media/skill-eval-2026-09-13/sea/`.
- Navigation measurements: `media/skill-eval-2026-09-13/navigation/navigation-runtime.json`.
- First-prize trace, retained run JSON and sixteen screenshots:
  `media/skill-eval-2026-09-13/prize/`.

Human pacing, ordinary first-career completion, campaign balance and the later career
arc remain explicit gaps.
