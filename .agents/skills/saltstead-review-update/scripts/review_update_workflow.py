import json
from pathlib import Path

# Saltstead Gemini 4 Tiered Agentic Review & Update Workflow
# Invoked via Antigravity's `run_workflow` tool.
#
# Args:
#   mode: "audit" (read-only) | "autonomous" (branch -> review -> patch -> verify -> re-review)
#   scope: Focus description (default: current uncommitted changes / V2 slice)
#   branch: Target git branch for autonomous mode (default: "agy/saltstead-review-update")
#   max_fixes: Maximum findings to implement in one autonomous batch (default: 3)
#   max_rounds: Maximum fix -> re-review iterations (default: 2)
#   deep_model: Model tier for deep review/synthesis/core fixes (default: "inherit" = Gemini 4 Neon)
#   fast_model: Model tier for triage/docs/boilerplate (default: "flash" = Gemini 4 Hydrogen)
#   repo_path: Absolute path to Saltstead repo (defaults to WORKSPACES[0] or CWD)
#   baseline_bundle_path: Optional pre-collected baseline snapshot file (useful when outside workspace)
#   run_live_probes: Whether autonomous mode should run targeted live:* scripts (default: True)
#   report_path: Optional absolute path to save the synthesized Markdown report

mode = args.get("mode", "autonomous")
scope = args.get("scope", "Current working tree and V2 captaincy/career/harbour slice")
branch = args.get("branch", "agy/saltstead-review-update")
max_fixes = int(args.get("max_fixes", 3))
max_rounds = int(args.get("max_rounds", 2))
deep_model = args.get("deep_model", "inherit")
fast_model = args.get("fast_model", "flash")
repo_path = args.get("repo_path") or (WORKSPACES[0] if WORKSPACES else str(Path.cwd()))
baseline_bundle_path = args.get("baseline_bundle_path")
run_live_probes = bool(args.get("run_live_probes", True))
report_path = args.get("report_path")

rubrics_path = str(
    Path(repo_path)
    / ".agents"
    / "skills"
    / "saltstead-review-update"
    / "references"
    / "rubrics.md"
)

FINDING_SCHEMA = {
    "type": "object",
    "properties": {
        "id": {"type": "string"},
        "severity": {
            "type": "string",
            "enum": ["blocker", "regression", "assurance-gap", "polish"],
        },
        "title": {"type": "string"},
        "files": {"type": "array", "items": {"type": "string"}},
        "evidence": {"type": "string"},
        "counterexample": {"type": "string"},
        "recommended_fix": {"type": "string"},
        "verification_hook": {"type": "string"},
        "complexity": {"type": "string", "enum": ["routine", "deep"]},
    },
    "required": [
        "id",
        "severity",
        "title",
        "files",
        "evidence",
        "recommended_fix",
        "verification_hook",
        "complexity",
    ],
}

AUDIT_RESULT_SCHEMA = {
    "type": "object",
    "properties": {
        "auditor": {"type": "string"},
        "summary": {"type": "string"},
        "checked_files": {"type": "array", "items": {"type": "string"}},
        "findings": {"type": "array", "items": FINDING_SCHEMA},
        "limits": {"type": "array", "items": {"type": "string"}},
    },
    "required": ["auditor", "summary", "checked_files", "findings", "limits"],
}

TRIAGE_SCHEMA = {
    "type": "object",
    "properties": {
        "branch": {"type": "string"},
        "dirty_tree": {"type": "boolean"},
        "verify_passed": {"type": "boolean"},
        "verify_summary": {"type": "string"},
        "architecture_files": {"type": "array", "items": {"type": "string"}},
        "causality_files": {"type": "array", "items": {"type": "string"}},
        "physics_visual_files": {"type": "array", "items": {"type": "string"}},
        "docs_drift_files": {"type": "array", "items": {"type": "string"}},
        "notes": {"type": "string"},
    },
    "required": [
        "branch",
        "dirty_tree",
        "verify_passed",
        "verify_summary",
        "architecture_files",
        "causality_files",
        "physics_visual_files",
        "docs_drift_files",
        "notes",
    ],
}

SYNTHESIS_SCHEMA = {
    "type": "object",
    "properties": {
        "verdict": {
            "type": "string",
            "enum": ["pass", "partial-pass", "fail"],
        },
        "executive_summary": {"type": "string"},
        "prioritized_findings": {"type": "array", "items": FINDING_SCHEMA},
        "selected_batch_ids": {"type": "array", "items": {"type": "string"}},
        "unresolved_limits": {"type": "array", "items": {"type": "string"}},
        "markdown_report": {"type": "string"},
    },
    "required": [
        "verdict",
        "executive_summary",
        "prioritized_findings",
        "selected_batch_ids",
        "unresolved_limits",
        "markdown_report",
    ],
}

PATCH_RESULT_SCHEMA = {
    "type": "object",
    "properties": {
        "finding_id": {"type": "string"},
        "status": {"type": "string", "enum": ["patched", "blocked", "skipped"]},
        "files_changed": {"type": "array", "items": {"type": "string"}},
        "verify_command": {"type": "string"},
        "verify_passed": {"type": "boolean"},
        "summary": {"type": "string"},
    },
    "required": [
        "finding_id",
        "status",
        "files_changed",
        "verify_command",
        "verify_passed",
        "summary",
    ],
}

REREVIEW_SCHEMA = {
    "type": "object",
    "properties": {
        "decision": {"type": "string", "enum": ["APPROVED", "REQUEST_CHANGES"]},
        "verify_passed": {"type": "boolean"},
        "live_probe_notes": {"type": "string"},
        "blocking_issues": {"type": "array", "items": {"type": "string"}},
        "residual_limits": {"type": "array", "items": {"type": "string"}},
        "summary": {"type": "string"},
    },
    "required": [
        "decision",
        "verify_passed",
        "live_probe_notes",
        "blocking_issues",
        "residual_limits",
        "summary",
    ],
}


# ---------------------------------------------------------------------------
# Phase 1: Baseline & Diff Triage (Gemini 4 Hydrogen)
# ---------------------------------------------------------------------------
phase("Phase 1: Baseline & Diff Triage (Hydrogen)")
log(f"Mode={mode} | Scope={scope} | Repo={repo_path}")

if baseline_bundle_path:
    triage_instruction = (
        f"Read the pre-collected baseline snapshot at `{baseline_bundle_path}` using `read_file` "
        f"(do NOT run shell commands). Also inspect `{repo_path}/package.json` if needed."
    )
else:
    branch_note = (
        "Do NOT modify any files or switch branches (read-only audit)."
        if mode == "audit"
        else (
            f"Ensure we are on dedicated branch `{branch}` (create from HEAD if needed; "
            f"NEVER discard uncommitted files and NEVER run deploy)."
        )
    )
    triage_instruction = (
        f"Working in `{repo_path}`: {branch_note} Run `git status -sb`, `git diff --stat`, "
        f"and `npm run verify` to establish a fresh baseline."
    )

triage = await agent(
    f"""Saltstead Baseline & Diff Triage.
{triage_instruction}

Scope requested: {scope}

Partition the most important files to audit (using absolute paths under `{repo_path}`) into four targeted review buckets (at most 10 high-signal files per bucket so each specialist auditor stays sharp and deep):
1. `architecture_files`: Core V2/harbour/boarding modules, `src/main.js`, `src/v2-runtime.js`, `scripts/verify-v2-structure.mjs`, pure modules at risk of 300-line or THREE/DOM drift.
2. `causality_files`: Gameplay/career/captaincy/signal/boarding-approach modules, save/checkpoint logic, and key live/verify scripts (`scripts/live-v2-prize.mjs`, `scripts/verify-voyage-preparation.mjs`, `src/boarding-approach.js`, `src/career-runtime.js`, `src/captain-runtime.js`, etc.).
3. `physics_visual_files`: Camera, harbour physics/manoeuvre/berths, navigation/quarry-pilot, wave/glitter/ocean modules if modified or relevant to scope.
4. `docs_drift_files`: `AGENTS.md`, `CLAUDE.md`, `package.json`, `docs/GAME-TESTING.md`, `docs/V2-REVISION-REVIEW.md`, `docs/skill-evals/2026-09-13/assessment.md`, `docs/game-plan/review.json`, `.claude/settings.json`, `.codex/hooks.json`, `.agents/hooks.json`.

Return strictly structured JSON matching the schema.""",
    schema=TRIAGE_SCHEMA,
    role="Triage & Baseline (Hydrogen)",
    model=fast_model,
)
log(
    f"Triage complete: branch={triage['branch']}, dirty={triage['dirty_tree']}, "
    f"verify_passed={triage['verify_passed']}"
)


# ---------------------------------------------------------------------------
# Phase 2: Parallel Fresh-Eyes Specialist Auditors (3x Neon + 1x Hydrogen)
# ---------------------------------------------------------------------------
phase("Phase 2: Parallel Specialist Review (3x Neon + 1x Hydrogen)")

specialists = [
    {
        "name": "Architecture & Pure-Logic Boundaries",
        "section": "Section 1 (Architecture & Pure-Logic Boundaries)",
        "model": deep_model,
        "files": triage["architecture_files"],
    },
    {
        "name": "Gameplay Causality & Anti-False-Positive",
        "section": "Section 2 (Gameplay Causality & Anti-False-Positive)",
        "model": deep_model,
        "files": triage["causality_files"],
    },
    {
        "name": "Physics, Shaders, Navigation & Visual Gates",
        "section": "Section 3 (Physics, Shaders, Navigation & Visual Gates)",
        "model": deep_model,
        "files": triage["physics_visual_files"],
    },
    {
        "name": "Docs, Hooks, Verify Coverage & Drift",
        "section": "Section 4 (Docs, Hooks, Verify Coverage & Drift)",
        "model": fast_model,
        "files": triage["docs_drift_files"],
    },
]


def build_auditor_prompt(spec):
    files_text = "\n".join(f"- {f}" for f in spec["files"]) or "- (Inspect repo root as needed)"
    bundle_note = (
        f"\nYou may also read the baseline snapshot at `{baseline_bundle_path}` via `read_file`."
        if baseline_bundle_path
        else ""
    )
    return f"""Saltstead Independent Audit — {spec['name']}.
You are a fresh-eyes reviewer. Do NOT edit any files. Read files directly via `read_file` (do not run destructive commands).

1. Read `{rubrics_path}` and apply **{spec['section']}** strictly.
2. Audit scope: {scope}
3. Baseline status: branch={triage['branch']}, dirty_tree={triage['dirty_tree']}, verify_passed={triage['verify_passed']} ({triage['verify_summary']}).{bundle_note}
4. Priority files to read and audit:
{files_text}

Rules:
- Read the actual code/docs before making any claim. Cite exact file paths, line numbers, and symbol names.
- Every finding must include a concrete `evidence` quote/observation, a `counterexample` (how it fails or escapes existing checks), a `recommended_fix`, and a `verification_hook` (exact `verify-*.mjs` or `live-*.mjs` check to add/strengthen).
- Classify `complexity` as `"deep"` (needs Gemini 4 Neon) or `"routine"` (safe for Gemini 4 Hydrogen).
- Keep findings tight, factual, and high-signal (at most 6 strongest findings). Also list honest `limits` (what you could not prove from static code inspection alone).
Return strictly structured JSON."""


audit_results = await parallel(
    specialists,
    lambda s: agent(
        build_auditor_prompt(s),
        schema=AUDIT_RESULT_SCHEMA,
        role=f"Audit: {s['name']}",
        model=s["model"],
    ),
)

total_raw_findings = sum(len(r["findings"]) for r in audit_results)
log(f"Specialist audits finished: {total_raw_findings} total raw findings across 4 auditors.")


# ---------------------------------------------------------------------------
# Phase 3: Synthesis & Prioritized Fix Plan (Gemini 4 Neon)
# ---------------------------------------------------------------------------
phase("Phase 3: Synthesis & Evidence Report (Neon)")

synthesis = await agent(
    f"""Saltstead Review Synthesis & Fix Plan.
Do NOT edit any game source files.

Scope: {scope}
Mode: {mode}
Max autonomous fixes per batch: {max_fixes}
Baseline triage:
{json.dumps(triage, indent=2)}

Raw specialist audit reports:
{json.dumps(audit_results, indent=2)}

Tasks:
1. Deduplicate and cross-check all findings from the 4 specialist auditors.
2. Rank `prioritized_findings` strictly by severity (`blocker` -> `regression` -> `assurance-gap` -> `polish`) and player impact. Assign clean IDs (`F1`, `F2`, ...).
3. Choose up to {max_fixes} highest-value, cleanly bounded finding IDs for `selected_batch_ids` (the recommended next autonomous branch batch).
4. Compile `unresolved_limits` honestly (e.g., human playtest feel, unrun live browser journeys, fixture assumptions — never overclaim).
5. Write a clear, concise, Saltstead-style Markdown report in `markdown_report` following `docs/V2-REVISION-REVIEW.md` discipline: Scope & Verdict, Baseline Gate Status, Ranked Findings (with exact files, counterexamples, and verification hooks), Recommended Next Autonomous Batch, and Honest Limits.

Return strictly structured JSON.""",
    schema=SYNTHESIS_SCHEMA,
    role="Synthesize Evidence & Fix Plan (Neon)",
    model=deep_model,
)

log(
    f"Synthesis verdict: {synthesis['verdict']} | "
    f"{len(synthesis['prioritized_findings'])} ranked findings | "
    f"Recommended batch: {synthesis['selected_batch_ids']}"
)

if report_path:
    Path(report_path).parent.mkdir(parents=True, exist_ok=True)
    Path(report_path).write_text(synthesis["markdown_report"], encoding="utf-8")
    log(f"Saved Markdown report to {report_path}")


# ---------------------------------------------------------------------------
# Phase 4 (Autonomous mode only): Patch -> Verify -> Independent Re-Review
# ---------------------------------------------------------------------------
final_output = {
    "mode": mode,
    "scope": scope,
    "triage": triage,
    "synthesis": {
        "verdict": synthesis["verdict"],
        "executive_summary": synthesis["executive_summary"],
        "prioritized_findings": synthesis["prioritized_findings"],
        "selected_batch_ids": synthesis["selected_batch_ids"],
        "unresolved_limits": synthesis["unresolved_limits"],
    },
    "report_path": report_path,
    "rounds": [],
}

if mode == "autonomous" and synthesis["selected_batch_ids"]:
    findings_by_id = {f["id"]: f for f in synthesis["prioritized_findings"]}
    selected = [
        findings_by_id[fid]
        for fid in synthesis["selected_batch_ids"]
        if fid in findings_by_id
    ][:max_fixes]

    feedback_from_prev_round = ""
    for round_idx in range(1, max_rounds + 1):
        phase(f"Phase 4.{round_idx}: Implement & Verify Batch (Round {round_idx}/{max_rounds})")

        async def apply_one(finding):
            impl_model = deep_model if finding["complexity"] == "deep" else fast_model
            extra = (
                f"\nPrevious independent re-reviewer requested changes:\n{feedback_from_prev_round}\n"
                if feedback_from_prev_round
                else ""
            )
            return await agent(
                f"""Saltstead Scoped Patch Implementation — {finding['id']}: {finding['title']}.
Working directory: `{repo_path}` on branch `{branch}`.

Finding details:
{json.dumps(finding, indent=2)}
{extra}
Requirements:
- Respect `AGENTS.md` and `.agents/rules/saltstead-review-loop.md` strictly.
- NEVER hand-edit `src/earthdata.js` or `src/harbour-berths.js`.
- Keep new modules <= 300 logical lines and pure modules free of THREE/DOM imports.
- Pair the fix with the deterministic verification check named in `verification_hook` (never weaken existing assertions or grant state in live drivers).
- Run the targeted verify script AND confirm it passes.
Return strictly structured JSON.""",
                schema=PATCH_RESULT_SCHEMA,
                role=f"Patch {finding['id']} ({'Neon' if impl_model == deep_model else 'Hydrogen'})",
                model=impl_model,
            )

        patch_results = await pipeline(selected, apply_one)

        phase(f"Phase 4.{round_idx}b: Independent Fresh-Context Re-Review (Neon)")
        rereview = await agent(
            f"""Saltstead Independent Re-Review (Round {round_idx}/{max_rounds}).
You are a fresh-eyes Gemini 4 Neon reviewer who did NOT write these patches. Do NOT edit files.

1. Read `{rubrics_path}` Section 5 (Independent Re-Reviewer Sign-Off Checklist).
2. In `{repo_path}`, inspect `git status -sb` and `git diff` for all changes made in this round:
{json.dumps(patch_results, indent=2)}
3. Run `npm run verify` in full and confirm exit 0.
4. {'Run relevant targeted `live:*` probes if gameplay, harbour, boarding, or camera code changed (note any server requirement or fixture limits honestly).' if run_live_probes else 'Live probes disabled for this run; record that explicitly in residual_limits.'}
5. Verify every checklist item (root cause fixed, counterexample check added, no weakened tests, pure-module/300-line rules respected, generated files untouched).
6. Return `APPROVED` only if zero blocking issues remain; otherwise return `REQUEST_CHANGES` with exact actionable `blocking_issues`.
Return strictly structured JSON.""",
            schema=REREVIEW_SCHEMA,
            role=f"Independent Re-Review R{round_idx} (Neon)",
            model=deep_model,
        )

        final_output["rounds"].append({
            "round": round_idx,
            "patches": patch_results,
            "rereview": rereview,
        })
        log(
            f"Round {round_idx} re-review: {rereview['decision']} "
            f"(verify_passed={rereview['verify_passed']})"
        )
        if rereview["decision"] == "APPROVED":
            break
        feedback_from_prev_round = "\n".join(rereview["blocking_issues"])

print(json.dumps(final_output, indent=2))
