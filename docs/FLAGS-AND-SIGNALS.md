# Flags, duties and the first choice

Living design, updated 12 September 2026. V2 implements the two-stage faction/home
choice, flag-specific duties and targets, observed-contact signalling, physical
finite supply transfer and naval misconduct consequences. See
[V2 playable scope and evidence](V2.md) for the authoritative implemented boundary.
Courier networks, detailed signal books and pirate associate relationships below
remain extensions and must not be advertised as current mechanics.

[Home havens and port access](HAVENS-AND-PORTS.md) adds four designated pirate
home choices, faction-specific service ports and neutral ports with contested
approaches. Its home-selection step follows the faction comparison below.

## 1. The two purposes

**Royal Navy: protect your squadron and the merchant ships under its protection.**
Keep sea lanes open, bring convoys through, rescue crews and suppress pirates.
Success is what survives and reaches harbour, as well as which enemy is defeated.
A captain who chases a fleeing pirate while losing the convoy has made a poor
operational choice, even if the eventual kill pays a small bounty.

**Pirates: win a fortune for your crew and keep your chosen haven independent.**
Capture valuable ships, bring prizes and sea-won supplies home, break a blockade
run and take the named naval flagship. The V2 operations make home delivery and
an afloat prize matter; a wider associate/compact simulation remains future scope.

The pirate haven compact is Saltstead's fictional faction structure, not a claim
that historical pirates formed one benevolent navy. Your associates recognise
agreed articles; rival pirate captains remain rivals. Merchants you rob are still
victims of piracy. Independence describes the pirates' ambition, not moral immunity.

This gives the sides comparable purpose with different incentives: the Navy keeps
trade moving under its protection; pirates take from that trade to sustain their
own fortunes and refuge. Both care for crews, ships and allies, but their interests
conflict. Neither faction needs to sink every opponent or accept every assignment.

## 2. Reciprocal operations

| Situation | Naval objective | Pirate objective |
|---|---|---|
| Merchant convoy | Bring the merchants safely through; maintain an escort screen. | Separate a valuable ship, take it and escape before support closes. |
| Captured prize | Recover a friendly vessel and its crew. | Shepherd the prize home with enough hands left to defend your own ship. |
| Supplies bound for a haven | Intercept the identified hostile supply vessel at sea. | Escort an allied supplier or capture stores to keep the haven operating. |
| Blockade or naval sweep | Stop a named pirate flotilla using a bounded sea operation. | Break a gap, lead the patrol away or run essential supplies through. |
| Disabled friendly ship | Defend, replenish or escort it to shelter. | Rescue an associate, recover their prize or bargain for their cargo. |
| Powerful rival | Defeat a threat to the shipping you protect. | Defeat a rival threatening your crew's trade and home waters. |

Protection missions need outcomes beyond kills: arrivals, crews recovered, losses
avoided and supplies delivered. Pirate prizes are usually more valuable afloat;
destruction spends the opportunity. Rewards come from completed sea actions, with
port settlement. Roles should guide ordinary encounter AI as well as mission text:
navy patrols react to observed attacks on protected trade, and raiders choose
profitable vulnerable targets instead of universally attacking the player.

**Future compact extension:** haven allegiance could add rescue leads, named contacts
and planned joint ventures beyond the current home board and prize fence.
It does not grant every black flag authority over every other pirate. Attacking
your own compact's ships or stealing their reserved prizes costs that relationship.
An agreed joint raid can share proceeds; pirate allies are paid partners, not a
standing state-funded squadron waiting for a global distress button.

Haven pressure is a bounded, visible campaign condition. A blockade can make a
particular service route difficult or create a relief operation; it cannot erase
the player's home, confiscate banked progress while offline or close every recovery
port. Keep existing minimum survival services. Supporting a haven is periodic
adventure, not a recurring mandatory resource tax or settlement-management game.

## 3. Communication that belongs aboard a sailing ship

Use a small **prearranged signal book**: flags and pennants by day, arranged
lanterns by night, and blank gun reports to attract attention or convey a few
agreed alarm signals. Detailed terms and distant instructions travel with people
and written messages. Choose a message in plain language; the crew performs the
signal. Learning the code is optional captain's-desk content, never an input test.

Historical basis and limits:

- RMG's collection documents sailing/fighting instructions from 1673 onwards and
  the development of fleet signal books. This supports the early sailing-era
  foundation, not a universal modern flag alphabet. [RMG Signals Collection](https://www.rmg.co.uk/collections/objects/rmgc-object-531528)
- Its 1783 CORMORAN book explicitly includes day, fog and night arrangements,
  and signals using sails and guns. [RMG, MER/2](https://www.rmg.co.uk/collections/archive/rmgc-object-483581)
- Howe's 8 June 1777 standing orders, article XIV, describe powder-only signal
  guns and lanterns exposed together once positioned. This is evidence for the
  mechanism, not a justification for transplanting his whole later code into
  an earlier setting. [Transcription, article XIV](https://hmsrichmond.org/standing.htm)
- Perrin's historical survey traces earlier flag, gun and lantern arrangements
  in chapter V; exact meanings changed between codes. [Perrin, British Flags](https://www.gutenberg.org/files/46370/46370-h/46370-h.htm)

Game messages and their precise flag/light combinations are a deliberately small
fictional code built from these period methods. Do not label invented combinations
as authentic Royal Navy orders. Use prearranged meanings rather than later
alphabetic semaphore, Morse flashes, radio or the modern International Code.
The generic flare/rocket interface is retired in the V2 sailing-era design;
that choice does not assert that all historical pyrotechnic signals were unknown.

| Communication | What the captain can do | Limit |
|---|---|---|
| Day hoist | Request assistance, request a meeting for provisions, identify an enemy, follow or withdraw. | Recipient must read the flags; distance, smoke, weather and obstruction matter. |
| Night lanterns | Convey a restricted prearranged set of requests/answers. | Visible light positions, not arbitrary blinking text; shorter usable message set. |
| Signal gun | Draw attention or issue a recognised simple alarm. | Hearing a report is not receiving a target identity, inventory or exact position. |
| Close hail / boat | Exchange terms, identify a need, agree quantities or carry written orders. | Range or actual boat journey; boat work depends on conditions. |
| Dispatch vessel / port message | Deliver detailed orders, reports or a distant request. | The carrier must reach the recipient; no instantaneous round trip. |
| Departure instructions | Agree a route, fallback anchorage and supply rendezvous before sailing. | Contact lost means the other ship follows its last received orders. |

Flags, lanterns and guns are general sailing-era methods, but the current request
UI is a Navy career advantage backed by its eligible support network. Pirate signal
books and associate responses remain a future extension. Unknown ships do not
automatically decode or answer a request.

## 4. What the signalling rule changes in play

For a commissioned Navy captain, G is now **Signals**, offering 'Request assistance',
'Request provisions' and 'Arrange meeting'. The
system chooses a supported method and names the limitation if there is none.
The captain can signal without already having a hostile target.

Making a signal creates an attempt, not an answered request. A real eligible
recipient must perceive and understand it; an answer is only displayed once that
answer reaches the player. Fog can permit an alarm to be heard while preventing
the detailed hoist or the acknowledgement being read. 'No answer received' does
not prove no ship exists nearby. Gun signals can also alert an enemy to your presence.

V2 removed the old offshore reinforcement shortcut. A
distant patrol may be represented economically as a route record, but it must
receive a message through a valid contact, relay or courier before changing its
orders. Rendering it later is acceptable; conjuring a knowledgeable responder
because the player pressed G is not. A minimal first version uses direct contacts
and prearranged meetings; courier/relay networks can follow.

V2 requires a currently observed eligible contact. A future port briefing may mark
patrol routes, prearranged supply meetings and feasible dispatches. Ordinary distress
recovery remains an explicit abstract recovery option, not a falsely simulated naval response.

After acknowledgement the crew estimates arrival from observed position/course
and the plan: 'making towards us; perhaps two minutes'. This is a local estimate,
not remotely transmitted GPS. If contact is lost, retain 'last seen' and the last
agreed meeting. Changing course, cancelling a request or redirecting support only
changes the responder's instructions when the new message actually reaches it.
The responder can independently retreat from observed danger under standing orders.

## 5. Relative advantages and obligations

| | Royal Navy | Pirates |
|---|---|---|
| Purpose | Protect squadron and merchant shipping; suppress piracy. | Enrich your crew, bring prizes home and sustain an independent haven. |
| Reliable strength | Organised cooperation, arranged supplies, recognised service and lawful prize rewards. | Freedom to choose prey, stronger personal takings and nimble raiding. |
| Assistance | Eligible naval ships and willing merchants, reached through real signals or meetings. | Self-supply through trade, fishing, salvage or capture; no naval supply entitlement. |
| Targets | Identified pirates and hostile threats; protected traders are not ordinary prey. | Merchants, naval stores and rival pirates, with consequences for chosen allies. |
| Cost of the choice | Protective duties, restricted plunder and serious consequences for abusing the commission. | Naval pursuit and responsibility for your own supplies and home deliveries. |
| First aim | Bring a merchant through a local passage and deal with a small pirate threat. | Take a modest prize or supplies, then bring the gain safely back to your haven. |

Existing pirate +12% speed / +30% plunder remain the current numeric baseline,
not a historical claim. Keep tunable figures in one gameplay source; the eventual
opening's expandable details must read the implemented rules. Do not promise
superior crew or free repairs for the Navy unless those are actually introduced.

## 6. Opening promise and extension notes

### Choose your colours

**Royal Navy — Protect the passage**

Protect your squadron and the merchant ships sailing under its protection.
Hunt pirates, rescue crews and bring convoys safely into harbour.

- Your advantage: naval cooperation, arranged supplies and rewards for service.
- Your constraint: merchant ships are under your protection. Robbing them can
  cost you your commission and turn your own side against you.
- When in trouble: signal a ship within reach or make for an agreed rendezvous.
  Help must receive your message and sail to you.

**Pirates — Make your fortune. Keep your haven free.**

Choose your prey, capture prizes and bring wealth and supplies home.
Look after your crew and bring the gains from named operations home.

- Your advantage: faster raiding, richer plunder and freedom to choose your targets.
- Your constraint: the Navy hunts you. Supplies and dependable allies are yours
  to secure; a black flag does not make every pirate your friend.
- When in trouble: fish, trade, use distress recovery or take a weaker ship.
  A damaged vessel can still make a smaller success.

**Either flag:** explore the world, follow the Broken Atlas, build your crew and
command larger ships. Your colours change your duties, targets and support.

Buttons: **Take the King's commission** / **Raise the Black Flag**.

Show the same categories side by side on desktop and as equally prominent stacked
cards on smaller screens. Duties, benefits and costs appear before the choice;
neither card is preselected. A future expanded briefing can add detail without
changing these terms. A future change of allegiance should be a career act with
consequences, not a free toggle that grants both sets of benefits. V2 saves retain
their chosen allegiance.

## 7. Teach the promise through the first voyage

The current naval first operation spawns a protected merchant and a small pirate
threat in reachable water. Success requires real hostile contact, at least 600 m
sailed and the merchant arriving without loss. Signals are separately available
against observed contacts; the later relief operation requires a physical transfer
from its real responder.

The current pirate first operation provides a manageable coaster that must be
taken afloat and delivered at the selected home. The second operation requires
4 stores captured from its assigned supply trader to be physically landed there.
Later missions add a defended blue-water prize, a 12-store blockade run and a named
naval flagship.

Acceptance: after the choice and first voyage, a new player can say whom they
protect, whom they may attack, what their advantage costs and how to get help.
Test the actual faction journeys. A page of accurate copy does not establish this.
Signal tests must reject help through land/fog without a valid channel, an unseen
instant acknowledgement, an updated rendezvous never transmitted and an invented
offshore responder. A contact within range, a received reply and physical arrival
must succeed. All advertised differences must correspond to shipped behaviour.

The implemented entry and signal journey is Tier B gameplay and is covered by the
V2 verification path. The remaining courier, code-book and associate-system ideas
are Tier C design until a playable implementation and matching evidence exist.
