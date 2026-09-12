// Authored trading corridors; lanes.js validates their sailing connections.
export const LANES = [
  // Havana runs the Straits of Florida and up the channel INSIDE the Bahamas
  // before standing east — the rhumb line to (28,-72) crosses the Bahama banks
  { id: 'treasure-fleet', name: 'The Treasure Fleet', marks: [
    { port: 'havana' },
    { lat: 24.5, lon: -80.4, width: 4000, choke: true }, // the Straits of Florida
    { lat: 27.5, lon: -79.2, width: 5000 },              // the channel off the banks
    { lat: 28, lon: -72, width: 12000 },
    { lat: 34, lon: -40, width: 15000 },
    { lat: 37, lon: -12, width: 4000, choke: true },
    { port: 'cadiz' },
  ] },
  // The world wraps east-west (earth.js dxWrap/wrapX), so a lane MAY cross +/-180:
  // routing and the helmsman take the short way across the seam.
  { id: 'north-atlantic', name: 'The North Atlantic Packet', marks: [
    { port: 'boston' },
    { lat: 44, lon: -50, width: 14000 },
    { lat: 49, lon: -22, width: 12000, choke: true },
    { port: 'bristol' },
  ] },
  // Manila clears her own bay, works north up Luzon's west coast, and exits
  // the Balintang Channel — the rhumb line east crosses Luzon itself; the
  // eastbound then dips SOUTH of Hawaii (the rhumb at 18-20N crosses it)
  { id: 'manila-galleon', name: 'The Manila Galleon', marks: [
    { port: 'manila' },
    { lat: 14.25, lon: 120.3, width: 3000 },              // the mouth of Manila Bay
    { lat: 15.8, lon: 119.4, width: 5000 },               // off the Zambales coast
    { lat: 19.3, lon: 120.5, width: 5000 },               // rounding Cape Bojeador
    { lat: 20.3, lon: 122.3, width: 4000, choke: true },  // the Balintang Channel
    { lat: 18, lon: 150, width: 14000 },
    { lat: 20, lon: -170, width: 15000 }, // crosses the dateline — wrap handles it
    { lat: 17.4, lon: -155.2, width: 10000 },             // south about Hawaii
    { lat: 18, lon: -120, width: 8000 },
    { port: 'acapulco' },
  ] },
];
