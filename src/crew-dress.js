// Faction dress shared by distant deckhands and close boarding characters.
// Navy boarding parties wear the game's red marine coats and white cross-belts.
export function crewFaction(type) {
  if (type === 'navy') return 'navy';
  if (type === 'pirate' || type === 'raider' || type === 'ghost') return 'pirate';
  return 'merchant';
}
export function crewDress(type, seed = 0) {
  const faction = crewFaction(type), n = Math.abs(Math.floor(seed)) || 0;
  if (faction === 'navy') return { faction, label: 'Navy marines', coat: 0xb5262e,
    shirt: 0xeee3c7, trousers: 0xe4d9ba, trim: 0xeee3c7, hat: 'tricorn', belts: true };
  if (faction === 'pirate') return { faction, label: 'Pirates', coat: [0x302d30, 0x49372d, 0x303d37][n % 3],
    shirt: 0xd8c7a0, trousers: 0x433c36, trim: 0x9c3b37, hat: n % 2 ? 'bandana' : 'tricorn', sash: true };
  return { faction, label: 'Merchant sailors', coat: [0x426d87, 0x517f97, 0x355b77][n % 3],
    shirt: 0xe9dfc4, trousers: 0x9e9176, trim: 0xe9dfc4, hat: 'cap', vest: true };
}
