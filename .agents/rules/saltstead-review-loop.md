---
trigger: always_on
description: Saltstead Gemini 4 agentic review and autonomous branch-update discipline.
---

# Saltstead — Antigravity Review & Update Discipline

These rules complement root `AGENTS.md` and `docs/GAME-TESTING.md` for Antigravity + Gemini 4 workflows.

## 1. Branch & Working-Tree Safety
- **Autonomous update loops always work on a dedicated git branch** (e.g., `agy/improve-<topic>-YYYYMMDD`), never directly on `main` and never running `npm run deploy`.
- **Never discard or silently commit an existing dirty working tree.** If `main` has uncommitted changes (such as ongoing V2 work), either run in read-only audit mode (`mode="audit"`) or explicitly branch/snapshot from the current state only after verifying how the user wants uncommitted work handled.

## 2. Gemini 4 Model Tiering
- **Gemini 4 Neon (`inherit` / `pro`):** Use for independent specialist code reviews (architecture, gameplay causality, shader/physics math), root-cause synthesis, multi-file gameplay/engine edits, and final independent re-review sign-off.
- **Gemini 4 Hydrogen (`flash`):** Use for diff triage, mapping changed modules to `verify-*.mjs` / `live-*.mjs` gates, log parsing, boilerplate regression test scaffolding, and documentation/drift audits.

## 3. Non-Negotiable Saltstead Invariants
- **Guarantees are instruments, not prose.** Every bug fix or behavioural update must pair with a deterministic `scripts/verify-*.mjs` assertion (with a regression counterexample where feasible) or a measured `scripts/live-*.mjs` probe.
- **Pure-logic boundary:** Pure modules under `src/` must keep **zero `THREE` / DOM imports**. New modules must stay at or under **300 logical lines** (non-empty, non-`//` comment lines; legacy exceptions: `main.js`, `ship.js`, `merchantlayer.js`, `mapui.js`).
- **No false-positive shortcuts:** Never weaken a verify assertion, accept an unrelated ship/outcome, or inject gold/hull/crew/progress in a live journey script to make a probe turn green. Preserve failed observations and fixture limits alongside passing results.
- **Fresh eyes before sign-off:** The agent context that wrote a patch may not sign off on it. Every update batch must pass `npm run verify`, relevant `live:*` browser checks (with actual visual inspection for camera/UI/rendering claims), and an independent Gemini 4 Neon re-review agent.
