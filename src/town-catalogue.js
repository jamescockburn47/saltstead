// Fictional working districts, grounded in regional port forms rather than
// reconstructions of a single historical year. Every district has sea business.
export const TOWNS = {
  'port-royal': { name:'Port Royal', style:'caribbean', plan:'quay', tavern:'The Drunken Parrot', export:'sugar', imports:['tea','silk'], rumour:'The Plate Fleet lies off Florida. Recover silver before the next convoy.' },
  nassau: { name:'Nassau', style:'caribbean', plan:'loose', tavern:'The Black Anchor', export:'rum', imports:['cloth','timber'], rumour:'Dead sails gather in Bermuda. Salvage a fragment, then escape its water.' },
  havana: { name:'Havana', style:'spanish', plan:'plaza', tavern:'El Faro', export:'sugar', imports:['porcelain','spices'], rumour:'The treasure routes run east. Rich holds attract armed escorts.' },
  bristol: { name:'Bristol', style:'english', plan:'warehouses', tavern:'The Copper Kettle', export:'cloth', imports:['tea','spices'], rumour:'Welsh waters shelter a dragon. Fire during the stoop, then recover the hoard.' },
  'cape-town': { name:'Cape Town', style:'dutch', plan:'avenue', tavern:'The Gabled Gull', export:'cloth', imports:['silk','tea'], rumour:'The Dutchman rounds the Cape by night. Hold alongside, then win her deck.' },
  'hong-kong': { name:'Hong Kong', style:'chinese', plan:'fishing', tavern:'The Salt Creek House', export:'tea', imports:['cloth','spices'], rumour:'Sail for Japan with tea and return with porcelain. The eastern atlas waters lie beyond the strait.' },
  macao: { name:'Macao', style:'chinese', plan:'plaza', tavern:'The Two Harbours', export:'silk', imports:['rum','cotton'], rumour:'The Portuguese factors need dispatches carried to Manila. Quiet salvage pays better than a broken mast.' },
  canton: { name:'Canton', style:'chinese', plan:'warehouses', tavern:'The River Lantern', export:'tea', imports:['cotton','spices'], rumour:'Tea chests and silk wait for an ocean passage. The Dragon Palace offers a rarer cargo.' },
  nagasaki: { name:'Nagasaki', style:'japanese', plan:'lanes', tavern:'The Harbour Lantern', export:'porcelain', imports:['sugar','silk'], rumour:'Ryūgū lies south of these islands. Hold over the palace while your divers seek the pearl.' },
  osaka: { name:'Osaka', style:'japanese', plan:'canal', tavern:'The Rice Ledger', export:'rice', imports:['cotton','sugar'], rumour:'Warehouses feed the inland sea. Beyond it, the sea monk watches captains who fire in his waters.' },
  bombay: { name:'Bombay', style:'indian', plan:'yard', tavern:'The Teak Anchor', export:'timber', imports:['tea','porcelain'], rumour:'Teak and cotton pay for a crossing to the Cape. Listen for the Roc beyond Madagascar.' },
  cochin: { name:'Cochin', style:'indian', plan:'fishing', tavern:'The Pepper Bales', export:'spices', imports:['cloth','porcelain'], rumour:'Load pepper for the Straits, and keep enough crew to work both the sweeps and guns.' },
  madras: { name:'Madras', style:'indian', plan:'bazaar', tavern:'The Surf Boat', export:'cotton', imports:['tea','timber'], rumour:'Coromandel cloth crosses the Bay of Bengal. Follow the monsoon roads to Malacca.' },
  calcutta: { name:'Calcutta', style:'bengali', plan:'river', tavern:'The River Pilot', export:'cloth', imports:['spices','porcelain'], rumour:'River cargoes meet ocean hulls at the pilot roads. A dispatch to Colombo earns a clean purse.' },
  surat: { name:'Surat', style:'indian', plan:'bazaar', tavern:'The Merchant’s Courtyard', export:'cotton', imports:['tea','sugar'], rumour:'The Arabian Sea routes reward a full hold. Leviathan keeps the northern Red Sea.' },
  colombo: { name:'Colombo', style:'indian', plan:'fort', tavern:'The Cinnamon Quay', export:'spices', imports:['cotton','rice'], rumour:'Turn east for the Straits or west for the Cape. Carry cinnamon and a fresh commission.' },
  batavia: { name:'Batavia', style:'dutch', plan:'canal', tavern:'The Canal Warehouse', export:'spices', imports:['cloth','tea'], rumour:'The Company needs dispatches north to China. Repair before the long South China Sea leg.' },
  malacca: { name:'Malacca', style:'straits', plan:'lanes', tavern:'The Strait’s Rest', export:'spices', imports:['silk','cotton'], rumour:'The strait links the Indian Ocean with China. Every distant market has a different appetite.' },
  'hoi-an': { name:'Hội An', style:'straits', plan:'river', tavern:'The Lantern Wharf', export:'silk', imports:['cotton','rum'], rumour:'Faifo’s silk fetches a better price overseas. Japan’s pearl waters offer another kind of fortune.' },
  manila: { name:'Manila', style:'spanish', plan:'fort', tavern:'The Galleon’s Bell', export:'sugar', imports:['silk','porcelain'], rumour:'Cargoes meet here from both sides of the Pacific. Keep a hand free for the helm.' },
};

export const GOOD_BASE = { rum:18, sugar:24, cloth:30, tea:34, silk:54, spices:42, porcelain:62, cotton:22, timber:28, rice:16 };
