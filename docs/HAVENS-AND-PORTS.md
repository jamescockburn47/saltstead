# Home havens, port access and contested arrivals

Living design, updated 12 September 2026. V2 implements eight faction homes,
one access category for each of 33 service places, faction-gated harbour services,
a 420 m neutral inner-quay truce, admitted-port recovery and labelled chart access.
See [V2 playable scope and evidence](V2.md) for the authoritative implemented
boundary. Relationship systems, scheduled neutral departures, local sanctions and
changing home remain longer-term proposals in this document.

## 1. A home you choose

After choosing the Black Flag, choose **one designated haven**. It establishes the
initial departure, home operations board and the port where home-delivery proofs
settle. It persists with the career rather than merely selecting a spawn. The chart
marks it as HOME and can centre the selected service place.

The four implemented pirate homes use geography and opening copy to establish character:

| Haven | Reason to choose it | Trade-off |
|---|---|---|
| Port Royal | Open Caribbean water and nearby lanes; balanced introduction. | Valuable traffic attracts patrols and rival captains. |
| Nassau | Coastal interception and shallow-water escape; a natural home for small, nimble raiders. | Large ships use a safe outer roadstead and tender; their draft limits the escape routes available to them. |
| Tortuga | Windward Passage sea room and a direct raiding identity. | Contested water and prize crews stretch the muster. |
| Île Sainte-Marie | Indian Ocean prizes and long expedition routes. | Longer stretches between admitted service ports demand better preparation. |

These are identities and route conditions, not hidden numerical bonuses. All eight
homes have verified safe departures and can launch every operation in their faction.
The first operation uses the same evidence standard at each equivalent home.

All admitted pirates can buy basic services and fence prizes at other pirate havens.
Only the selected home issues the pirate career operations. Named relationships,
local privileges and joint ventures described below are future extensions.

Home benefits should favour returning without forcing it: named crew contacts,
better information about local prizes, standing-based fencing terms and planned
joint ventures. Do not multiply generic speed buffs or require returning home for
every repair. Provisioning a haven is a mission outcome, not endless tribute.

**Future extension:** allow changing home by visiting the new haven and signing its articles.
Show the relationships and active compact obligations affected before the change.
It does not teleport the ship, refill supplies, duplicate starter rewards or erase
misconduct. Keep prior earned records; local privileges follow current allegiance.
Changing an allegiance is distinct from replacing an inn checkpoint. Banked gold
retains the existing Locker rules; selecting a home does not invent a new bank.

## 2. Three access categories

| Port policy | Pirate captain | Naval captain | Protection and opportunities |
|---|---|---|---|
| Pirate haven | Admitted; the chosen home also issues career operations. | Ordinary entry and services refused. | Basic services and pirate prize fencing. |
| Naval / regulated port | Ordinary entry and services refused. | Admitted unless the commission is revoked. | Basic services, prize court, career board and active-commission naval aid. |
| Neutral port | Admitted. | Admitted under the same rule. | Public services and a symmetric 420 m inner-quay truce. |

Category describes **game access**, not national ownership. A foreign regulated
port may admit the Royal Navy by Saltstead's fictional agreement without becoming
a British possession. Neutral means open to the two player factions under local
rules, not historically neutral in every conflict. This is an alternate-history
service map; it does not assert that these cities historically welcomed pirates.
Keep their architectural and local identities intact.

Naval standing and misconduct are visible. Suspension removes commissions and
preferential aid while preserving basic naval-port service; revocation refuses
naval ports. Pirate personal bars, neutral local sanctions, false colours and
clandestine entry remain future scope.

Refused access currently means labelled refusal and denied ordinary service. It is
not an invisible wall across the sea, and the chart can still plot the water.
Defender escalation for pressing into a hostile port remains future scope.

## 3. Initial access map

Implemented complete classification of the existing haven/dockyard IDs plus Spithead.
It is a fictional service map, not a historical allegiance claim.

| Category | Existing places |
|---|---|
| Pirate | Port Royal (`port-royal`), Nassau (`nassau`), Tortuga (`tortuga`), Île Sainte-Marie (`sainte-marie`). |
| Naval / regulated | Spithead (`spithead`), Boston (`boston`), Bristol (`bristol`), Cádiz (`cadiz`), Bombay (`bombay`), Madras (`madras`), Calcutta (`calcutta`), Manila (`manila`), Acapulco (`acapulco`), Callao (`callao`), Sydney Cove (`sydney`). |
| Neutral | Havana (`havana`), Lisbon (`lisbon`), Marseille (`marseille`), Cape Town (`cape-town`), Zanzibar (`zanzibar`), Batavia (`batavia`), Canton (`canton`), Nagasaki (`nagasaki`), Valparaíso (`valparaiso`), Rio de Janeiro (`rio`), Hong Kong (`hong-kong`), Macao (`macao`), Osaka (`osaka`), Cochin (`cochin`), Surat (`surat`), Colombo (`colombo`), Malacca (`malacca`), Hội An (`hoi-an`). |

Neutral crossroads keep both factions able to cross oceans; pirates take greater
exposure at these shared stops instead of inheriting the whole dockyard network.
Specialist goods, convenient routes and local information make those stops valuable
even when a longer friendly-port route exists. Public neutral services cost money;
naval standing does not entitle a captain to seize local goods or summon local guards.

Walkable town coverage and port admission are different properties. Spithead is now
a functioning policy-backed service place, safe home and arrival. Tortuga and
Sainte-Marie are playable homes with verified first-operation launches. The access
matrix remains in the separate keyed `port-policy.js` layer.

This proposal does not expand or re-date the existing era-mixed port roster.
Historical chronology of that roster is a separate setting issue; communication
still follows the sailing-era constraints in FLAGS-AND-SIGNALS.md.

## 4. Neutral ports: useful contact, dangerous departures

V2 gives the port two rule spaces. **The inner 420 m is under a local truce; the
outer roadstead and approaches are contested water.** Do not describe the whole
neutral anchorage as sanctuary. Opposing ships may be visible at neighbouring
berths, exchanging news, taking supplies and preparing to leave.

At the quay, the runtime symmetrically suppresses firing, boarding and ramming when
either actor or target is protected. Persistent local violations, controlled
departures and rival town encounters remain future extensions.

The remainder of this section is the extended neutral-traffic design. Ordinary V2
traffic can fight outside the truce, but it does not yet schedule port-specific
rivals, departure groups, waiting actions or last-seen harbour reports.

Beyond the marked truce boundary, the other side can shadow, intercept or attack.
A naval vessel may identify a pirate and wait outside. A pirate may watch a navy
ship escorting a rich merchant out. Neutral authorities defend the local peace,
not your entire onward voyage. Their guards cannot be hired as free private escorts.

Risk comes from actual traffic and intentions, not an unavoidable fight rolled
when the shop closes. Busy neutral routes have a higher chance of opposing sails
than friendly ports. Seed schedules independently of opening menus. Ships keep
their identity and history; they do not spawn on the boundary with knowledge of
every player's cargo. Last-seen reports can age and enemies can lose contact.

Before sailing, show known ships outside, last-seen time/bearing and a preview of
the boundary. Offer useful choices: wait for traffic to pass, depart with a friendly
group, use another navigable exit, leave under poor visibility, or choose a different
port in the first place. Poor visibility conceals both sides and hinders signalling;
it is not automatic invisibility. AI does not learn a departure simply because the
player clicked a button; it must observe it or follow a plausible prior plan.

**Future extension:** waiting at a berth could run a bounded 'await departure'
action with an explicit time advance and a preview of relevant supply/mission effects. This differs from current
paused shore/menu time and needs its own implementation. It cannot repair the hull,
complete commissions or make arbitrary threats vanish. Ordinary shopping/shore
leave retains solo pause, so there is no menu-time starvation or unseen pursuit.

No indefinite spawn camping: arrivals have a collision-clear safe berth, departures
never materialise inside a hostile broadside, and hostile visits have finite jobs
and patrol durations. Validate at least one practical way to leave or wait for a
gap in each neutral-port fixture. Entry to the protected zone stops attacks across
its boundary symmetrically; the player cannot fire out of immunity or repeatedly
refill rewards by entering and leaving. Full repairs still consume their normal cost.

Example: a damaged pirate brig can afford repairs in Havana but spots a naval
patrol in the outer roads. The captain buys canvas, hears the patrol's last known
course and joins a departing associate after the patrol moves on. A different
captain accepts the longer passage home to avoid Havana entirely. Both are real
choices; neither is defeated by an unannounced fight on exiting the port panel.

## 5. Chart, supplies and recovery use the same rules

The chart now uses distinct icons and written labels: PIRATE HAVEN, NAVAL PORT,
NEUTRAL PORT. It adds HOME to the designated haven and displays ADMITTED / REFUSED /
CONDITIONS.
Colour supplements these labels. A neutral port reads: 'Both flags admitted.
Truce at the quay. Hostile ships may wait in the approaches.'

The captain's harbour page lists policy-backed access and services, and distress
recovery selects an admitted provisions port. A future route comparison could show
the shorter neutral stop with the longer friendly stop, remaining provisions and known
approach danger. Keep geographic navigability separate from permission and threat:
a route through water is not a promise of welcome or safety from enemy ships.
News and signals update known risk through real delivery, not remote omniscience.

Apply one access policy to chart choices, direct port interaction, town services,
automated catch/survey settlement, prizes, recruitment, commissions and recovery.
Hiding a button is insufficient if another action can still trade at a barred port.
Neutral markets can buy ordinary cargo; stolen hulls require an eligible fence,
and naval prize rewards require lawful capture. The existing blanket half-price
dockyard fencing rule must not undermine the new geography of access.

Basic food/water and minimum repair assistance are available at admitted service
ports, not all ports irrespective of allegiance. Verify an achievable chain of
stops for each faction, hull draft and regional expedition, including a damaged
return. Do not send wreck survivors to the geographically nearest hostile yard.
Use a reachable admitted recovery port; home is a preference only when feasible.

If personal sanctions remove every ordinary option, the abstract distress service
provides a designated relief landing with subsistence and minimum recovery. It
does not reopen a hostile shop, grant faction benefits or teleport the captain
across the world to the selected home. Preserve existing combat-loss costs and
bound any voyage advance so the recovery does not award travel or story progress.

## 6. Opening sequence and saved identity

The implemented order is **choose colours → choose home → begin the first voyage**.
Pirates choose Port Royal, Nassau, Tortuga or Île Sainte-Marie; Navy captains choose
Spithead, Boston, Bombay or Sydney. A neutral port can become an advanced departure
choice later without becoming a faction home.

Earlier relationship-heavy pirate selection copy below is retained as a future direction,
not the current opening promise:

> Choose your haven. This is where your crew belongs: bring prizes home, build
> relationships and help keep its sea routes open. Other pirate havens may welcome
> you, but this compact is your own. You can change allegiance later in port.

Both factions then see:

> Your ports welcome you. Enemy ports refuse ordinary service. Neutral ports trade
> with both sides: the quay has a truce, but hostile ships may wait offshore.

Each current home card names its region, character, drawback, first operation and
the real limit on available help. The world chart labels faction access, HOME and
active operation contacts. A richer pre-departure regional preview remains future scope.

V2 saves home identity, faction, standing, misconduct, completed missions and active
operation evidence with the voyage/checkpoint state. Distress recovery selects an
admitted service port. V2 intentionally does not define legacy-career migration.

## 7. Implemented checks and future acceptance

The implemented verification covers all 33 policy places, both player flags, all
eight safe homes, all ten operation definitions, neutral truce geometry and admitted
recovery. The more elaborate persistent neutral rival/departure simulation remains
future work and should use the acceptance cases below when built.

Current checks are 1, 2, 4 and 5 below; items 3 and 6 include the future persistent
neutral-rival and home-change extensions.

Focused proof:

1. Each home choice starts at that haven with a feasible first objective, clear
   regional character and equal basic readiness.
2. Every listed port has exactly one access category. A pirate and a navy captain
   get the stated result across every service path, including automatic settlement.
   Opposing flags and damaged hulls cannot enter barred shops through alternate UI.
3. Neutral contact includes an actual enemy ship with a bounded plan. The captain
   can observe it, trade under the truce and make a viable departure decision. A
   friendly arrival remains calmer in the same measured traffic scenario.
4. Gunfire, ram damage and boarding cannot cross truce protection in either
   direction. A transaction/menu pause does not become an opportunity for invisible
   damage. Leaving never places the hull inside an opponent or terrain.
5. Forecast/recovery tests reject the nearest geographically close but barred port.
   Regional routes remain provisionable by both flags; a deep, damaged flagship
   needs valid safe water rather than the sloop's shallow escape.
6. A future home-change or persistent-rival system must survive reload without
   resetting sanctions, transferring a home or erasing a rival.

No UI promise of 'neutral danger' is proved by a random attack count. Inspect the
actual arrival → report → service → departure journey and its alternatives. This
design also changes current broad proximity-based encounter/boarding exclusions:
replace them coherently with explicit access/protection geometry and verify the
real game loop. Fresh independent review is required for implementation that
changes saved careers or the deployed entry journey.
