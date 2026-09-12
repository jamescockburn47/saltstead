// The Broken Atlas: four regional branches, with two proofs needed per branch.
// Gold below is NEW payment only. Existing salvage/monster/expedition purses remain separate.
export const STORY_CHAPTERS = [
  { id: 'atlantic', name: 'The Lost Atlantic', haven: 'port-royal', pitch: 'Recover two pieces of the drowned atlas from the western waters.' },
  { id: 'north', name: 'The Northern Covenant', haven: 'tortuga', pitch: 'Win two northern witnesses: sea, sky, or the people of the skerries.' },
  { id: 'south', name: 'Beyond the Cape', haven: 'sainte-marie', pitch: 'Bring back two proofs from the southern storm roads.' },
  { id: 'east', name: 'The Dragon King’s Debt', haven: 'nassau', pitch: 'Seek two eastern seals before settling the debt beneath the Pacific.' },
];
const row = (id, chapter, action, objective, relic, effect, gold, xp) =>
  ({ id, chapter, action, objective, relic, effect, gold, xp });
export const STORY_SITES = [
  row('bermuda-triangle', 'atlantic', 'escape', 'Salvage a derelict, then sail out of the Triangle alive; a chart visit earns nothing.', 'Truebearing needle', 'reload', 450, 150),
  row('plate-fleet', 'atlantic', 'dive', 'Heave to and finish a dive over the Plate Fleet wrecks.', 'Silver sounding lead', 'repair', 0, 100),
  row('mary-celeste', 'atlantic', 'salvage', 'Match speed alongside a ghost-fleet derelict and salvage its abandoned hold.', 'Empty captain’s watch', 'reload', 0, 110),
  row('fountain-of-youth', 'atlantic', 'restored', 'Heave to at the spring and fill the ship’s sweet-water casks.', 'Bimini water flask', 'repair', 0, 90),
  row('el-dorado', 'atlantic', 'expedition', 'Heave to at the Amazon launch and complete the longboat expedition.', 'Gilded river chart', 'speed', 0, 180),
  row('dragons-wales', 'north', 'hoard', 'Drive the dragon back with three hits in its stoop, then heave to at the hoard and send the longboat.', 'Snowdon scale', 'rig', 0, 200),
  row('kraken-deep', 'north', 'slain', 'Sever every Kraken arm with guns and crew axes; fleeing does not claim its seal.', 'Kraken beak', 'reload', 0, 200),
  row('corryvreckan', 'north', 'rim-passage', 'Sail at least 126° around the outer rim for eight seconds; touching the core resets the trial.', 'Jura tide stone', 'speed', 280, 100),
  row('maelstrom', 'north', 'rim-passage', 'Sail at least 126° around the outer rim for eight seconds; touching the core resets the trial.', 'Lofoten knot', 'rig', 350, 130),
  row('selkie-skerries', 'north', 'recruited', 'Anchor through 25 seconds of night to sign the Selkie covenant; keep a berth free to take her aboard.', 'Sealskin promise', 'repair', 0, 130),
  row('flying-dutchman', 'south', 'boarded', 'Find the Dutchman in foul weather, hold alongside for five seconds, and take her cursed cargo.', 'Ghost captain’s lantern', 'reload', 0, 200),
  row('roc', 'south', 'driven-off', 'Hit the Roc three times while it stoops and recover its dropped plunder.', 'Roc pinion', 'rig', 0, 180),
  row('leviathan', 'south', 'slain', 'Sever every arm of the Red Sea leviathan; a retreat is survival, not a victory.', 'Leviathan tooth', 'reload', 0, 200),
  row('white-whale', 'south', 'evaded', 'Dodge a telegraphed White Whale charge in open water; enduring an automatic hit is not a victory.', 'Ivory wake token', 'speed', 420, 150),
  row('cape-horn', 'south', 'passage', 'Sail through the inner storm waters for twenty seconds, then leave on the far side with the hull afloat.', 'Horn stormglass', 'rig', 650, 180),
  row('charybdis', 'east', 'rim-passage', 'Sail at least 126° around the outer rim for eight seconds; touching the core resets the trial.', 'Messina tide ring', 'speed', 320, 120),
  row('sirens', 'east', 'passage', 'Cross the inner becalmed water for twenty seconds and leave on the far side; sweeps keep steerage.', 'Wax-bound conch', 'rig', 300, 110),
  row('umibozu', 'east', 'passage', 'Cross the inner sea-monk waters for twenty seconds without firing, then leave on the far side.', 'Silent monk’s bowl', 'repair', 450, 150),
  row('ryugu', 'east', 'dive', 'Heave to above the Dragon Palace and finish a pearl dive.', 'Dragon King’s pearl', 'repair', 0, 150),
  row('davy-jones', 'east', 'bank', 'Complete any three regional chapters, then consign at least 1,000 gold to the Locker in one offering.', 'The Unbroken Atlas', 'speed', 0, 400),
];
export const STORY_BY_ID = Object.fromEntries(STORY_SITES.map(s => [s.id, s]));
export const STORY_EFFECTS = {
  speed: { name: 'maximum sailing speed', amount: .015, cap: .08 },
  reload: { name: 'gun reload time', amount: .025, cap: .12 },
  rig: { name: 'rigging damage resisted', amount: .04, cap: .20 },
  repair: { name: 'dockyard repair discount', amount: .04, cap: .20 },
};
