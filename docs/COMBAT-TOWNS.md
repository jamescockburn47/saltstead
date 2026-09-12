# Boarding and shore leave

Implemented and verified locally, 12 September 2026. No deployment.

Boarding now runs a deterministic first-person gun/sword fight with supporting
crew, enemy fire, collision/shot cover, weapon cooldowns, captain death and loot
on victory. NPC hunters close on stopped/dismasted targets and additional hostile
encounters can appear every 130 seconds outside harbour/shore sanctuary when no
other hostile is nearby (90-second initial grace).

Port Royal, Nassau, Havana, Bristol and Cape Town have bounded, fictionalised
1700s districts reached by tender. Trade rum/sugar/cloth, recruit, buy supper,
read rumours, repair/upgrade hulls, sell prizes, and save at the inn. The rest of
Earth remains non-walkable. Local scenes pause the solo voyage; boarding uses
two connected encounter hulls sized by ship class. It is not free movement
between continuously simulated world hulls.

Acceptance: an aimed miss must miss; cover must stop a shot; reload must prevent
repeat fire; hostile crew must shoot and close for sword combat; doing nothing
must be capable of killing the captain. Death restores the explicit checkpoint,
including the ledger, without autosaving a dead/incomplete encounter over it.
Town streets must be traversable, walls solid, services reachable, transactions
bounded by gold/capacity, and the tender must return to the same voyage.

Smallest mechanism proof: deterministic boarding simulation with miss, blocked
shot, reload, sword reach, victory and unattended death counterexamples. Then
render and exercise that same simulation in a browser. One trial and one
evidence-led revision before reassessing failed mechanisms.

Checkpoint rollback is intentional game progress loss. Preserve the checkpoint
inside the ordinary additive save format, validate it without recursion, and
display the consequence before the player restores it. Existing saves acquire
an initial checkpoint on their first load.

Verification completed:

- `npm run verify`: full gate including the new `verify-adventure.mjs` passes.
- `npm run build`: passes; existing large-bundle warning remains.
- `npm run live:adventure -- http://127.0.0.1:5199`: passes guest entry, town
  walking, real market/recruitment actions, inn checkpoint, zoom/weapon input,
  death from actual NPC fire, reload-based recovery, automatic NPC boarding,
  world-chart closure, interrupted-fight refresh rollback, and aimed victory/loot.
- Pure checks reject wrong aim, shooting through cover, firing during reload,
  out-of-range sword strikes, invalid cargo, same-port arbitrage and land spawns.
  They also walk to every service in all five towns and simulate both hostile
  ship types closing from 700 metres to boarding range.
- Independent review found five material issues; all fixed and cleared on
  targeted rereview: death-refresh escape, NPC standoff preventing boarding,
  chart obstruction, missing cabin collision, incomplete runtime recovery.

Visual inspection: `media/town-street.png`, `town-market.png`, `boarding-aim.png`,
`boarding-death.png`, `boarding-victory.png`. Streets/services and opposing crew
are readable, the camera visibly zooms, and overlays leave the fight visible.
Desktop browser tested; touch controls are implemented but not device-tested.

Online multiplayer is not implemented. Read-only audit confirmed no Saltstead
relay locally or on the EVO; real PvP requires authoritative shared simulation,
authentication, persistence and a separate deployment. No production changes,
commits or pushes were made in this work.

## Port realism and voyage economy

Five districts now use procedural plaster, stone, timber and roof textures with
bump relief, deep window surrounds, shutters, balconies, regional gables, quay
furniture and vegetation. Buildings are consolidated by material. Rounded,
articulated NPCs have varied faces/clothing, finger geometry, walking and idle
motion. They remain stylised procedural characters, not photorealistic humans.
The harbour uses the existing Ocean shader; the district is raised above its
zero-height datum. The landing scene and voyage water shader were not redesigned.

Notice boards offer free dispatch commissions and freight commissions. Payment
requires the named destination and 1,000 game metres sailed outside harbour.
Freight requires six export crates before acceptance; these stay reserved in the
hold until delivery/cancellation. No acceptance payment, local completion,
duplicate collection or carried-over passage credit. Export trading, recruitment,
morale, ship repair/upgrades, prize brokerage and the inn support the sea loop.
Markets sell up to three surgeon's dressings: 24 gold each, 40 boarding health via
H or the touch button. Dead/full-health captains cannot use them. Checkpoints and
reloads retain commissions, passage progress, completed count and medicine.

`verify-port-voyage.mjs` is part of the canonical gate: it tests all routes,
reservation and delivery counterexamples, finite medicine, save/recovery and
actual articulated geometry. `npm run live:port-quality -- URL` exercises guest
entry, medicine purchase, commission acceptance, actual sailing-frame progress
and destination payment, then renders the regional styles. Long-distance arrival
uses a stated fixture; the test does not claim to sail each complete sea route.
Screenshots: `media/port-quality-*.png`. Visual verdict: substantially more
architectural depth and human detail than the previous boxes; repetitive street
layout and stylised faces remain. Touch/mobile performance is not device-tested.

## Boarding tactics, focus and competition

The September 12 revision replaces the isolated deck with two traversable hulls
and two guarded gangways. A two-second grappling phase precedes fighting. The
pure footprint drives geometry, rails, water exclusion, cover and NPC routes.
The captain must cross to secure an attacking victory; defending victories are
won on the captain's own ship. Blue coats identify crew, red coats opponents.

Right-drag or Z aims; focus spends five real seconds and runs combat at 30%
speed, including movement, reloads, AI and effects. Camera input stays responsive.
Release aim to recharge at 0.65 seconds per second. Aim sway is visible and shared
with the firing direction. Aimed fire reduces spread. Deterministic misfires
occur at 2–4.5% per trigger pull by experience, cost 1.3 seconds to clear, and
display a damp-pan cue. Switching to a sword is immediate; switching back retains
the unfinished gun reload. First-person hands and the sight move with the weapon.

C switches between boarding and holding to provide covering fire. All hands count:
up to twelve fight on deck per side; larger crews replace fallen fighters from
reserves after three seconds. Experienced crews reload faster, shoot more
accurately and have greater resilience. Experience is earned by surviving
boarding victories and saved with checkpoints. Ordinary new recruits dilute the
average; the unique Selkie joins as a veteran. Roughly a third of downed hands
are permanent losses; the rest recover aboard. Outnumbered survivors can surrender.
Player death still rolls back the checkpoint. No gore or instant fatal misfire.

`verify-boarding-tactics` is in `npm run verify`. It checks traversal, water
exclusion, AI routes, grappling readiness, focus exhaustion, preserved reloads,
shot accuracy/reliability, reserves, experience, save recovery and crew-versus-crew
outcomes over eight fixed seeds. In the 300-shot fixture, steady pistol aim hit
213 times versus 61 from the hip, with six misfires. This is a range fixture,
not a universal live hit-rate promise. Larger and veteran crews outperform the
smaller/green controls in actual combat simulation.

`live:boarding-tactics -- URL` stages an encounter, then uses real movement and
attacks to cross a defended gangway and win. It measures focus against real time,
checks orders and experience, and captures the gallery. `live:adventure` continues
to pass actual NPC death, recovery, enemy-initiated boarding and victory.
Independent review identified the old twelve-person cap and inconsistent recruit
experience; both were fixed and cleared on rereview. A 36-hand reserve audit
preserved alive + fallen + reserves throughout.

Run `node scripts/session-gallery.mjs` after both live checks to create the
offline, embedded-image `media/session-improvements.html`. Shots are actual
local renders with staged encounter/arrival fixtures, not concept images. The
ocean broadside system is shown for context; this revision chiefly changes
boarding. Online PvP remains a separate, unimplemented shared-simulation feature.
