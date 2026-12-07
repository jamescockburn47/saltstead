# Saltstead Specialist Review Rubrics

Every specialist auditor runs in a **fresh context** and must ground every finding in
exact file paths, line ranges, symbol names, and concrete failure modes or
counterexamples. Never invent issues; report `"OK"` / empty findings if a slice is clean.

---

## 1. Architecture & Pure-Logic Boundaries (Gemini 4 Neon)

Check:
1. **Pure-module isolation**: Pure logic modules under `src/` must have **zero `THREE` or
   DOM (`window`, `document`, `localStorage`) imports/globals**. Flag any accidental
   rendering or DOM coupling creeping into pure rules modules.
2. **300-logical-line cap**: New/V2/harbour modules under `src/` must stay at or under
   300 logical lines (non-empty, non-`//` comment lines; legacy exceptions: `main.js`,
   `ship.js`, `merchantlayer.js`, `mapui.js`). Also check whether newly added V2/harbour
   modules are actually registered in `scripts/verify-v2-structure.mjs` or another size
   gate — prose rules without a gate fail silently.
3. **Single source of truth across UI & runtime**: Captain desk, harbour panel, town
   services, and `v2-runtime.js` / `main.js` must compute costs, endurance, `PRIZE_CREW`,
   `hullAccess`, and `hullDimensions` from shared pure rules — never duplicate formulas in
   UI adapters.
4. **Legacy god-file creep**: Flag new gameplay logic added directly into `src/main.js`
   when it belongs in a focused module.

---

## 2. Gameplay Causality & Anti-False-Positive (Gemini 4 Neon)

Grounded in `docs/GAME-TESTING.md` and `docs/V2-REVISION-REVIEW.md`. Check:
1. **Action-to-consequence integrity**: Selecting an order, repair, signal, purchase, or
   crew assignment must produce a measurable state/resource change — not just update a
   display label or return a silent no-op.
2. **Conservation & provenance**: Finite food/water/donor stock, atomic port transactions,
   target-bound mission proof (unrelated traffic/escort kills or boardings must never
   advance an operation), and duplicate-event/replay rejection.
3. **Save & checkpoint rollback parity**: Voyage and checkpoint saves (edition 2) must
   persist and cleanly roll back captaincy, career, signals, crew experience/reserves,
   prize provenance, and misconduct without duplicating stores or losing mission state.
4. **Live-probe honesty & control gaps**: Inspect `scripts/live-*.mjs` (especially
   `live-v2-prize.mjs` and `live-harbour.mjs`) for:
   - Any illicit state grants (gold, hull, crew, enemy damage, mission credit).
   - Genuine root causes of known failures (e.g., why `live:v2-prize` reached 10.6 m from
     the mission coaster yet boarded ambient escort `esc-1` — distinguish control-script
     flaws vs production boarding/grapple selection ambiguity in `boarding-approach.js` /
     `main.js`).
   - Checks whose console pass message claims more than their assertions actually prove.

---

## 3. Physics, Shaders, Navigation & Visual Gates (Gemini 4 Neon)

Check (focus on any touched or recently added sea, harbour, navigation, camera, or
boarding spatial modules):
1. **Wave & foam invariants**: Stokes second harmonic (`q < 1/4`), LOD-independent wave
   and `breaking(x, z, t)` fields, `significantHeight()` vs `seaSignificantHeight()`.
2. **Shader precision & arithmetic**: No raw world coordinates fed into `fract` hashes
   (32-bit float mantissa collapse at 15–80 km from origin); emitted GLSL arithmetic
   guarded numerically, not just by constant string checks.
3. **Navigation, harbour & collision safety**: Exact coastline clearance via `hullDimensions`,
   no direct-line fallback after a failed route search, bounded local manoeuvre search off
   the hot frame path, safe grounding recovery & castoff.
4. **Camera & visual-gate gaps**: Check `src/ship-camera.js`, `src/boarding-camera.js`,
   `src/captain-interior.js`, and their verify scripts for arithmetic-only assertions that
   leave rendered framing regressions unguarded (e.g., `verify-voyage-preparation.mjs`
   claiming camera framing passed from distance arithmetic alone).

---

## 4. Docs, Hooks, Verify Coverage & Drift (Gemini 4 Hydrogen)

Check:
1. **Verify coverage gaps**: List every `src/*.js` module (especially untracked/new V2
   and harbour modules) that lacks a dedicated `scripts/verify-*.mjs` or is missing from
   the canonical `npm run verify` chain in `package.json`.
2. **Instruction & doc drift**: Compare `AGENTS.md`, `CLAUDE.md`, `docs/GAME-TESTING.md`,
   `docs/V2*.md`, and `docs/game-plan/review.json` for stale counts, outdated hook paths
   (e.g., `.Codex/settings.json` typo vs `.codex/hooks.json` / `.agents/hooks.json`), or
   contradictory statements.
3. **Generated-file & workspace hygiene**: Confirm `src/earthdata.js` and
   `src/harbour-berths.js` match their builders, and flag orphaned/stale files or
   untracked clutter that should be reviewed before committing or deploying.

---

## 5. Independent Re-Reviewer Sign-Off Checklist (Gemini 4 Neon)

Runs in a **brand-new context** after every autonomous implementation round:
- [ ] Every claimed fix resolves the root cause cleanly without breaking adjacent rules.
- [ ] Every fix is paired with a strengthened `scripts/verify-*.mjs` check (and counterexample where appropriate) — no weakened assertions.
- [ ] Full `npm run verify` exits 0 after the final edit; targeted `live:*` probe ran if gameplay/UI/camera changed.
- [ ] All touched/new modules respect pure-logic isolation and the 300-logical-line cap.
- [ ] Generated files (`src/earthdata.js`, `src/harbour-berths.js`) were not hand-edited.
- [ ] Unresolved limits, fixture assumptions, and unproved human-pacing claims are stated explicitly.
