# Regional district visuals

The twenty walkable districts are fictionalised sailing-age trading places. They
are not surveyed reconstructions. All models and texture maps are generated in
code. No source photographs or other external assets are shipped.

`town-architecture.js` supplies curved tile planes, ridge tiles, lattice panels,
arcades, parapets and hanging lanterns. `town-landmarks.js` replaces the former
universal chapel with guild gates, a customs gate, tiered keep, arcaded trading
halls, fortifications and civic towers. `town-quays.js` provides batten-sailed
harbour craft, merchant shades, lantern strings and a Cochin fishing net.
`port-person.js` varies work jackets, sashes, long tunics and headwear by region;
the underlying articulated character system and mixed port population remain.

Regional references consulted on 12 September 2026:

- [Hong Kong Antiquities and Monuments Office: Sam Tung Uk](https://www.amo.gov.hk/en/historic-buildings/monuments/new-territories/monuments_10/index.html)
  informed walled southern Chinese courtyard architecture. The game does not
  portray modern Hong Kong's skyline or label a colonial city as existing in 1700.
- [Dejima's official history](https://nagasakidejima.jp/english/history/) and
  [building guide](https://nagasakidejima.jp/guide-to-dejima/) informed Nagasaki's
  restrained timber/plaster trade compound. Osaka uses a different tiered skyline.
- [UNESCO: Melaka and George Town](https://whc.unesco.org/en/list/1223) and
  [UNESCO: Hoi An](https://whc.unesco.org/en/list/948) informed mixed trading-port
  shophouses and timber merchant halls. These references span periods; the game
  deliberately simplifies the detail rather than claiming an exact dated replica.
- [Kerala Tourism: Fort Kochi fishing nets](https://www.keralatourism.org/kochi/chinese-fishing-nets-kochi)
  informed the procedural shore-operated net at Cochin.

## Verification and inspection

`verify-town-architecture.mjs` executes every district's emitted building and
landmark geometry without a browser, rejects nonfinite coordinates, checks
different silhouettes/geometry counts and enforces the source line cap. It also
guards translated guild-wing roofs against the reproduced duplicated-centre roof
bug. This test establishes geometry integrity, not artistic quality.

`node scripts/live-regional-towns.mjs http://127.0.0.1:5199` renders the real
Adventure scenes for all twenty ports, records draw calls/triangles/texture counts,
and exercises Hong Kong tea purchase, inn checkpoint and tender return through
the service UI. Fixture placement shortens travel; it does not prove the sailing
routes. It also captures the actual Hong Kong sea-front geometry.

The images are in `media/regional-ports.html`. Manual inspection compared Hong
Kong, Nagasaki, Osaka, Bombay, Calcutta, Malacca, Bristol and Havana. Regional
differences are visible in roof curvature, lattice/arcade construction, civic
silhouettes, shade structures and work clothing. The first inspection exposed
overly blank end walls and civic facades; those gained geometric openings. A
separate review exposed guild roofs positioned over the centre rather than their
side wings; this is corrected and regressed.

Remaining visual limits: these are stylised districts; underlying walking areas
still share a broad quay/street structure, NPC body proportions and lighting are
shared, and monumental buildings are scenery beyond the walking boundary.
