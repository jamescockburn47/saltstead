---
name: saltstead-review-update
description: >-
  Runs Saltstead's tiered Gemini 4 multi-agent review and autonomous branch-update
  workflow. Use when asked to review, audit, debug, improve, or run an autonomous
  review-patch-verify-rereview cycle on Saltstead.
---

# Saltstead Gemini 4 Review & Update Workflow

Orchestrates a multi-phase, model-tiered agentic loop tailored to Saltstead's
verify-gated, evidence-led architecture:

- **Gemini 4 Hydrogen (`flash`)**: Diff triage, module-to-gate mapping, doc/hook drift
  auditing, and boilerplate regression test scaffolding.
- **Gemini 4 Neon (`inherit` / `pro`)**: Independent specialist code audits
  (architecture/boundaries, gameplay causality/anti-false-positive, physics/shaders/visual
  gates), synthesis, core gameplay/engine fixes, and independent fresh-context re-review.

## Modes

1. **`autonomous` (default for improvement runs):**
   - Verifies or creates a dedicated git branch (e.g. `agy/improve-<slug>`) without
     mutating `main` or deploying.
   - Runs baseline `npm run verify` + 4 parallel specialist auditors.
   - Selects up to `max_fixes` highest-severity actionable findings.
   - Runs scoped implementation + deterministic `scripts/verify-*.mjs` regression checks +
     `npm run verify` + targeted `live:*` browser checks when gameplay/UI/camera changed.
   - Spawns a **fresh-context Gemini 4 Neon re-reviewer** (never the implementer's
     session) to sign off (`APPROVED` / `REQUEST_CHANGES`), iterating up to `max_rounds`.
2. **`audit` (read-only):**
   - Leaves the repository completely untouched (safe for reviewing a dirty working tree
     on `main`).
   - Runs baseline checks + all 4 parallel specialist auditors + severity-ranked synthesis
     and fix plan.

## How to Run

1. Read [references/rubrics.md](./references/rubrics.md) if you need to customize focus
   areas before launching.
2. Execute the workflow script via `run_workflow`:
   - `ScriptPath`: `<repo_root>/.agents/skills/saltstead-review-update/scripts/review_update_workflow.py`
   - `Cwd`: `<repo_root>`
   - `Description`: Short summary of the review or improvement target.
   - `Args` (all optional except `repo_path` when no workspace is open):
     ```json
     {
       "mode": "autonomous",
       "scope": "Resolve live:v2-prize escort-boarding gap and camera-framing check gap",
       "branch": "agy/improve-v2-prize-and-camera",
       "max_fixes": 3,
       "max_rounds": 2,
       "deep_model": "inherit",
       "fast_model": "flash",
       "run_live_probes": true,
       "baseline_bundle_path": null
     }
     ```
   - For a **read-only audit** on a dirty tree, set `"mode": "audit"` (and optionally pass
     `"baseline_bundle_path"` pointing to a pre-captured baseline JSON/markdown snapshot
     if running outside an active workspace).
3. Inspect the workflow output, present the severity-ranked findings and evidence limits
   honestly (including any failing probes or unproved human-pacing claims), and link to
   changed files or saved reports.

## Guardrails

- Never edit generated `src/earthdata.js` or `src/harbour-berths.js` (enforced by
  `.agents/hooks.json`).
- Never weaken a verify assertion or inject gold/hull/crew/target state in a live driver
  to force a green run.
- Never run `npm run deploy` or bare `vercel` inside a review/update loop.
