# Legend scenery and creature audit

Local procedural rendering pass, September 2026. No external assets, title-scene
changes or ocean-shader changes. The twenty non-haven legends were inspected in
the actual browser. The four haven markers are outside this non-haven pass;
only Port Royal and Nassau among those four have walkable districts.

The original `LegendLayer` rendered only Corryvreckan and the Dutchman. Several
other encounters were HUD messages over empty sea. The Roc used the red dragon
body, Leviathan used the Kraken, and the White Whale damage timer did not use a
visible animal's position. Several coordinates were on land or too close to land
for the required approach, orbit or rim circuit.

## What is now visible

| Site | Visible identity and retained limit |
| --- | --- |
| Y Ddraig Goch | Articulated red dragon, crag nest, hoard marker. Smooth body; wings remain stylised membranes. |
| Bermuda Triangle | Three drowned signal gates and broken masts in the game's anomalous fog. |
| Kraken | Curved articulated tentacles, water churn, surfaced eye and wreck site. |
| Corryvreckan | Rotating spiral foam trails and flecks; whole trial circle lies in sea. |
| Flying Dutchman | Green ghost brig under the night sky; orbit and heading agree with its velocity. |
| Davy Jones | Drowned vault gate, lamps and offerings mark the banking water. |
| 1715 Plate Fleet | Exposed wreck ribs/masts, salvage marker and bullion. No underwater camera mode. |
| El Dorado | Amazon expedition station and ruined quay with palms. The city itself remains upriver narrative. |
| Maelstrom | Broad northern spiral with a rocky fringe; whole trial circle lies in sea. |
| Charybdis | Paired ruined columns and spiralling current; whole trial circle lies in sea. |
| Sirens | Seated figures with faces, bent arms and coiled tails beside a ruined lyre gate. |
| Umibōzu | Breathing black head, wet brow and nose, shaded sockets, faint mouth and base mist. Still an abstract shadow monk. |
| Roc | Layered tapered primary/secondary feathers, raptor brow, hooked bill, curled toes and fan tail; no dragon fire. |
| Leviathan | Horned, toothed sea-beast head with a dorsal spine; shares the tentacle combat family. |
| White Whale | Pale scarred body, blow, flukes and wake at the collision state's actual world position. |
| Ghost Fleet | Pale broken hulls and rigging mark the salvage water. |
| Fountain of Youth | Spring spray, broken colonnade and turquoise basin rings. |
| Selkie Skerries | Seals on small skerries, lamps indicating the waiting water. |
| Cape Horn | Rock stacks, wreckage, sea spray and high signal light under the local storm. |
| Ryūgū-jō | Tiered jade roofs, red gate and lamps on a weathered masonry platform with reef, pilings and submerged stairs. |

## Evidence and judgement

`scripts/live-legend-visuals.mjs` stages arrival, daylight/night and a photographer's
lens. It waits for actual monster phases rather than setting combat success.
`media/legend-<id>.png` holds each capture; `media/legend-visual-audit.json` records
scene presence, actual active zone, renderer counts and JavaScript errors. These
are rendered visual evidence, not proof of completing all twenty objectives.

The inspection criteria are: a recognisable visible subject; agreement between
the rendered and playable water; readable monster warning/attack silhouettes;
and bounded rendering resources when visiting different sites. Early captures
exposed land-crossing whirl rings, hidden eyes/nests, black PBR metals under the
voyage light rig and floating Siren poses. The revision addresses those specific
failures. Static geometry is consolidated and departing sites dispose their
geometry, materials and textures.

The complete capture pass visited all twenty sites without JavaScript errors and
every image was viewed. The six creature/ghost captures show actual stoop, grip,
warning or night phases. An isolated live renderer probe after the final revision
alternated Umibōzu and Ryūgū three times: texture counts stayed at 1/4 and geometry counts at 22/6;
disposing the last site returned both counts to zero. Cape Horn's spray was
consolidated from 166 site meshes to eleven.
The final resource results are retained in `media/legend-resources.json`.

A fresh visual review rejected the oval-winged Roc, unsupported palace and
featureless sea monk. A bounded revision replaced the Roc's wing surfaces with
layered curved feather geometry and raptor anatomy, grounded the palace on
masonry/reef/stairs, and sculpted the monk's wet face with low mist. The four-site
recapture (also including the relocated Sirens) completed without errors and
was viewed directly; `legend-visual-audit-revision.json` retains that run.

Verdict: the missing visual coverage is repaired, and creature families have
distinct bodies. This is still stylised procedural art, with repeated ruins and
simple faces; it is not a photorealistic environment upgrade. The shoreline
meshes are scenic setpieces, not additional walkable/collidable land. Whirlpool
trails show the field without deforming the ocean's height function.

The weakest visual scenes remain the small Selkie/Siren figures and the sparse
Ghost Fleet/Plate Fleet wreck grounds. They now identify their encounters, but
should not be described as richly populated locations. Dragon and Roc attacks
read as distinct animals; both remain visibly procedural. The gallery at
`media/legend-improvements.html` retains these qualifications beside the actual
images, alongside objectives and reward values read from `story-catalogue.js`.

`verify-legend-sites` checks all twenty safe action stations, renderer/mechanic
anchor equality, all of the Dutchman's orbit and numerical heading/velocity
agreement. `verify-monsters` retains the pure animation and combat checks. The
story, reward and evasion integration is verified separately by the gameplay
tests; screenshots alone do not certify it.
