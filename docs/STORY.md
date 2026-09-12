# Boarding and the Broken Atlas

The sea approach now requires five uninterrupted simulation seconds alongside.
Press E with overlapping decks, nearly parallel headings and matched velocity.
Opening the gap, turning away, changing sides or changing target clears progress.
Both ships keep moving throughout. Hostile ships give the same visible countdown;
their approach controller takes an alongside station and slows before contact.
The Flying Dutchman also uses this approach and then a six-defender deck battle.
Her cargo and story proof are awarded only after securing the deck.

F2, the **Broken Atlas** button, and haven contacts open the voyage journal.
Every one of the twenty non-haven legends supplies an objective, captain XP,
a named relic and either existing site loot or a new gold reward. Visits alone
do not award proofs. The four regions each require two different proofs; players
choose which encounters to complete. One/two/three regional seals unlock the
brig/corvette/frigate commissions. Three seals and an offering of at least 1,000
gold at Davy Jones complete the atlas and unlock the galleon. Gold prices remain
due. Existing owned ship classes remain usable.

Relics have executable, bounded effects: maximum sailing speed, gun reload,
rig damage resistance and repair bills. New proofs improve surviving crew
experience. Save and inn checkpoint snapshots include the proof ledger and
separate, declining dive yields for the Plate Fleet and Ryūgū. Death returns
story progress to the checkpoint. Partial challenges cancel on teleport/wreck.

The action families are:

- Kraken and Leviathan: independent battles, guns and crew axes against the arms.
- Wales and Roc: cannon fire during the real stoop; Wales additionally requires
  collecting the hoard. The Roc has a separate bird model and plunder reward.
- White Whale: five-second warning, predicted interception of the current course,
  then a fixed charge. Actual swept hull collision deals damage; steering clear
  earns the proof when the charge passes.
- Three whirlpools: sail a continuous 126° rim circuit, outside the core, for at
  least eight seconds. Their complete trial circles are in navigable water.
- Sirens, Umibōzu and Cape Horn: cross the inner waters and leave on the far side
  after at least twenty seconds underway. Umibōzu also requires no cannon fire.
- Mary Celeste and Bermuda: actual derelict salvage, including both spawn paths;
  Bermuda additionally requires sailing at least 200 metres and escaping alive.
- Plate Fleet/Ryūgū and El Dorado: keep station until the party returns. Leaving
  cancels the attempt. El Dorado launches from the Amazon roadstead.
- Fountain/Selkie/Locker: fill healing casks, keep the anchored night watch, and
  consign treasure. Full berths do not prevent earning the Selkie covenant.

`legend-sites.js` owns the actionable water stations. Historical `legends.js`
data remains unchanged. Rendered setpieces, encounter zones, journal courses
and named warden arrivals use the water stations. Procedural setpieces have no
external assets. See [LEGEND-VISUAL-AUDIT.md](LEGEND-VISUAL-AUDIT.md) for the
twenty-image inspection and remaining visual limitations.

## Verification

`npm run verify` includes boarding contact/pursuit, story ledger/checkpoint,
site actions, whale collision and site-clearance regressions. The independent
review's wrong-derelict and wreck-timer counterexamples are retained in
`verify-legend-actions.mjs`.

With the local dev server running (default live-script URL: port 5199):

- `npm run live:grapples`: real E input, 4.9/5 seconds, both sides' escape and
  entry, full NPC pursuit, ghost defenders and no early reward.
- `npm run live:story`: first-use journal, timed actions, independent sea
  monsters, full-crew Selkie, actual whale dodge, all six navigation trials,
  finale and IndexedDB persistence.
- `npm run live:story-bosses`: sky bosses and derelict story integration.
- `npm run live:legend-visuals`: twenty actual rendered encounters, staged
  arrivals and camera positions. Pictures establish appearance, not completion.

Headless live simulations suppress rendering and unrelated traffic while
advancing the actual game frame. Arrival fixtures and controlled steering are
explicit in those scripts. Images and JSON evidence are disposable `media/`
artifacts. Local verification does not deploy the public site.
