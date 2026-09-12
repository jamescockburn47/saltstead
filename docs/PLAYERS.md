# Player codes, names and local voyages

An ordinary player code is the existing ledger's reusable login credential.
Unused codes first ask for captain and ship names. Returning codes are submitted
with a blank name: the ledger returns its existing captain name rather than
renaming the account. No server authentication contract or privilege is changed.
Codes should be assigned one per player; warden codes are a separate permission.

Captain and ship names are bounded plain text. Names survive local auth,
autosaves, checkpoints and hull changes. Continue never displays the naming
form. Guest captains can choose names with New Voyage; blank guest names receive
the existing Sea Rover default. A new voyage may give its ship a different name.

Voyages remain in IndexedDB on this browser/device. There is one slot for each
account ID and one guest slot. A different device can recover the account's
captain name with its code, but cannot retrieve the local ship or voyage. This
release does not implement cloud saves.

Each tab retains its active login independently. Another tab signing in cannot
redirect the first tab's reload or death recovery into another player's save.
New tabs inherit the most recent browser login. Requests disable competing login
actions while pending; returning requests never submit stale naming fields.

## Save transition and recovery

At first boot after upgrading, the old `game` save is copied transactionally to
the initial player's slot (or guest if signed out). The old record is retained.
A migration marker prevents another account from inheriting that record, and an
existing account save is never overwritten. Every queued operation captures its
slot before it waits. Clearing queues behind writes, preventing resurrection.

This is a browser-local additive transition. No server data migration occurs.
If the UI release needs recovery, prefer a forward fix retaining save-storage.js.
Rolling back to 0.0.70 leaves the new account records intact but its older client
cannot read them; it only sees the retained legacy save. Do not delete the new
slots to make an old client appear current.

## First command

Every new voyage starts with one helmsman, including the one-berth Sloop.
Existing saves receive that initial hand once if their crew was empty; later
crew losses are not silently replenished on login. Unfinished beginners can
request a free apprentice when back at a port.

The First command guide reopens on each return until the first hull upgrade:
meet a harbourmaster for 150 gold, sail to a nearby practice buoy, then sail
back and put in for another 150 gold, crew experience and 900 gold of credit
towards the Cutter. Credit is applied in either shipyard and cannot be spent
on supplies or collected twice. Genuine sailing is required on both legs;
being within a port's broad interaction radius at the buoy does not count.

The welcome payment, completed trial and first Cutter establish return
checkpoints. Autosaves preserve unfinished passage progress between logins.
Existing upgraded captains skip the guide. Death recovery and later ship loss
do not reopen a completed starter reward. Training routes refuse land and
active legend zones; if an approach is unsafe, sail clear or use another port.

`node scripts/live-starter.mjs [URL] [starting-port]` checks actual entry,
helmsman sailing, return payment, reloads, shipyard credit and checkpoint recovery.
It accelerates the real physics while disabling rendering and unrelated NPC
encounters and fixing the storm clock, as the navigation test does.

## Verification commands

`npm run verify` includes login, save-slot and captain-profile checks.
`npm run live:save-slots` executes 21 actual IndexedDB ownership, queue and
migration checks. `npm run live:login-names` exercises first naming, code-only
return, continue, failed start, two players/tabs, and actual checkpoint reload.
The login test uses a mock ledger locally; a temporary ordinary code is used for
the public-site entry/return probe and revoked afterwards. User-issued codes
remain unclaimed. No credentials belong in repository files or test evidence.
