# Release 0.0.70

This release brings together deck boarding and evasion, checkpoint recovery,
coastline-safe helmsman routing, Broken Atlas story progression, regional port
districts and selectable departures. It remains the solo/NPC game; multiplayer
relay integration is not part of this release.

Feedback is permanently reachable during play from the Feedback button. The
dialog pauses the voyage and boarding simulation, clears held movement/aiming,
isolates keyboard and pointer interaction, and returns focus on close. Failed
submissions preserve their draft; one request can be pending at a time, with a
15-second timeout. The existing harbourmaster endpoint remains unchanged.

## Release checks

- `npm run verify`: canonical 80-script headless gate.
- `npm run live:feedback -- http://127.0.0.1:5199`: guest entry, sea/town/boarding
  input isolation, pause, focus, failed receipt and retry, and duplicate sends.
- `npm run live:feedback -- https://www.saltstead.app`: same journey against the
  released bundle. Artificial feedback receipts are intercepted in both runs;
  an invalid production submission separately probes the real endpoint without
  creating a ledger entry.
- `npm run live:starts` and `npm run live:regional-towns`: departure/save recovery
  and regional district/service coverage. Other session checks are documented in
  COMBAT-TOWNS, NAVIGATION, STORY and EASTERN-PORTS.

The session received per-feature review and an independent cross-file release
review. Screenshots and test logs remain disposable local evidence in `media/`.

## Deployment and recovery

Use `npm run deploy` on clean, pushed main. It verifies/builds, bumps both
package manifests, pushes the release commit and deploys through Vercel. The
remote install uses `npm ci`; the service worker cache version changes with the
release. Refresh an existing browser page to load the new interface.

Pre-release production deployment, confirmed 12 September 2026:
`dpl_Gfvw79vhkUg8LhX9Se8DmjCkNSVg`

Recovery command (Vercel CLI 51.6.1 supports this; do not run speculatively):

```powershell
vercel rollback https://saltstead-8va2ubjcb-james-cockburns-projects.vercel.app --yes
```

New save fields are additive within version 1. No production database migration
is performed. Browser saves remain local to each device/profile; recovering the
older release restores its supported fields, but cannot expose newer progress.
