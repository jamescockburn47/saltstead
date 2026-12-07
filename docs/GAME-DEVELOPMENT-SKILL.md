# Independent game development skills

The skills now live outside this game in the standalone collection
`C:\Users\James\Desktop\Game-Development-Skills`. They contain no Saltstead
dependencies or setting assumptions. This document records their local location
and historical evaluation; it is not included in the shared skills.

- `$evidence-led-game-development` — General Game Development: design, prototype,
  implement and test across genres, platforms and engines.
- `$open-world-game-development` — Open-World Game Development: traversal,
  persistent entities, streaming, simulation, systemic interactions and world change.
- `$automated-game-demo-video` — Automated Game Demo Video: scout a working game,
  choose shots, control play, record, edit and inspect an actual video, with explicit
  adapters for the available engine and recording tools.

Each works alone; combine them when the project benefits from their scopes. Source
folders are under the collection's `skills/`. `python package_skills.py` there
builds individual ZIPs and `dist/game-development-skills.zip` containing the collection.
Add `--install` to copy the same payloads into the configured Codex skills directory.
The earlier project-local packaging script has been retired.

Recipients extract the top-level skill folders into their own skills directory.
No game checkout, plugin or private connection is required. The portable payload
contains the skill instructions, optional Codex UI metadata, referenced guides,
templates and small supporting scripts. Actual game control still needs an adapter
to the game and recording tools available in the user's development environment.
Historical project fixtures and reports remain here under
`docs/skill-evals/initial/`, outside the independent source and all share packages.
The generalized skills have separate non-project usage scenarios in their own
collection's `tests/scenarios/`.

## Historical forward evaluation, 12 September 2026

A different agent from the skill author received only the skill, the fixture
and the blind request now under `docs/skill-evals/initial/`; the evaluator rubric was withheld.
It reproduced identical Repair/Recover/Action outcomes behind a passing test,
and support destroying the only target while leaving its operation active.
It then made one bounded revision and tested the actual local browser flow.

The result met the rubric's acceptance criteria: distinct consequences, finite
repair costs, explicit commanded support credit, once-only response, visible next
action and honest limits. The coordinator ran the strengthened check against the
original fixture and confirmed a failing exit. The rendered result was inspected.
This validates skill use on one synthetic case; it does not establish reliability
across engines or independently prove production game quality.

Detailed run evidence and the revised isolated fixture are retained under
`docs/skill-evals/initial/result/`. The original fixture and
withheld rubric remain unchanged so another consumer can repeat the trial.

This historical result evaluated the earlier skill. It is not evidence that the
revised general and open-world skills work across genres; consult their separate
scenario results for that narrower portability check.

## Current application, 13 September 2026

All three installed skills were applied to the existing local Saltstead V2 build.
The user's earlier creative brief was reused rather than replaced by an invented
description or a repeated questionnaire. No gameplay code was changed for this run.

The canonical 99-script verification chain passed. Four focused browser journeys
passed, but the ordinary first-prize journey failed when the automated captain
boarded an unrelated escort. The exact-target requirement rejected that false
positive; ordinary first-operation completion remains unproved.

The demo application added a repeatable recording adapter and shot list, preserving
actual input-to-consequence checks and separating staged starts from earned play.
See the [current assessment](skill-evals/2026-09-13/assessment.md),
[fresh browser evidence](skill-evals/2026-09-13/live-report.md),
[film method](skill-evals/2026-09-13/shot-plan.md) and
[editable living review](game-plan/index.html).

This is evidence from one browser-based 3D game. It does not establish cross-engine
reliability, a complete campaign, human enjoyment or a measured saving in tokens.
Publicity should describe applying the skills to an existing game; it should not
attribute all of Saltstead's earlier features or tests to this application.
