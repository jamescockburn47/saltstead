# Eastern ports and voyage departures

The chart now has 32 harbours. Ten additions are Hong Kong, Macao, Osaka,
Cochin, Madras, Calcutta, Surat, Colombo, Malacca and Hội An. Fifteen eastern
ports now have walkable districts, alongside the five existing western towns.
Calcutta is reached through its Bengal sea pilot roads rather than a fabricated
ocean anchorage at the inland city. Hong Kong represents earlier fishing and
trading settlements; these are fictionalised sailing-age places.

New Voyage offers fifteen named departures: Port Royal, Nassau, Lisbon, Cape
Town, Bombay, Cochin, Madras, Colombo, Hong Kong, Macao, Nagasaki, Osaka,
Malacca, Batavia and Manila. The original faction defaults remain available.
Each departure has a bounded search for safe water and a clear initial heading.
An invalid selection cannot erase an existing voyage. Continue restores the
saved position; checkpoint recovery retains the chosen origin.

Every walkable district offers trade, crew hiring, ship services, a checkpoint
and two onward commissions. Tea, silk, spices, porcelain, cotton, timber and
rice join rum, sugar and cloth. Regional exports and imports create profitable
sea passages; buying and reselling in the same port loses gold. Commissions
require offshore travel and arrival, and cargo contracts reserve their freight.

Buildings vary by plan, footprint, height and regional construction. Sea
frontages use the same regional architecture as shore districts. See
[REGIONAL-VISUALS.md](REGIONAL-VISUALS.md) for visual inspection, references and
remaining stylistic limits. The original landing scene is retained.

## Verification

`npm run verify` includes departure safety/save checks, regional economy and
coastline-safe commission routes, service accessibility, and emitted geometry
checks. `npm run build` checks the integrated browser bundle.

With the development server running, browser checks are:

```powershell
npm run live:starts -- http://127.0.0.1:5199
npm run live:regional-towns -- http://127.0.0.1:5199
```

The first exercises new voyage, continue, recovery and failed selection. The
second renders all twenty districts and exercises Hong Kong's tea purchase,
inn checkpoint and return to ship. Its disposable gallery is
`media/regional-ports.html`; screenshots use the actual game, with fixture
placement to shorten travel. Headless route tests separately establish safe
passages. Independent review found and resolved misplaced Chinese guild-wing
roofs. The visual comparison establishes recognisable regional differences,
not photorealism: broad street structure and NPC proportions remain shared.
