---
name: faustyna-workflow
description: Run the Faustyna product workflow from discovery and design through implementation and deployment. Use when asked to run a Faustyna workflow stage for a project.
license: MIT
compatibility: Agent Skills-compatible coding agents with file and user-interaction access.
---
# Faustyna Workflow

Use this skill to run one stage of a product workflow that begins with a public-app inspiration or guided discovery interview. It is platform-neutral: use the agent's available browser, file, research, design, test, and deployment tools without assuming a provider-specific command.

Invoke a normal stage as `faustyna-workflow <stage> <project-id> [literal-url]`. To collect the full brief and run the workflow from one entry point, invoke `faustyna-workflow interview <project-id>`; Hermes provides `/faustyna-interview`. To resume a prepared brief, invoke `faustyna-workflow autopilot <project-id> [input-file]`; Hermes also provides `/faustyna-autopilot`.

## Stages and contracts

1. `start` creates `context/projects/<project-id>/intake.md`.
   - Accept either a literal public HTTP(S) URL as inspiration or `guided-interview`.
   - Validate a unique kebab-case project ID. Do not research yet.
2. `research` reads `intake.md` and creates `research.md`.
   - For a link: observe only public pages, label facts versus hypotheses, and do not copy protected content or bypass login.
   - For an interview: capture user, problem, current alternative, MVP flow, domain rule, and non-goals. Do not invent requirements.
3. `shape` reads research and creates `product-brief.md`.
   - Confirm the product premise, user/problem, adapted patterns, deliberate differences, MVP flow, functional requirements, domain rule, non-goals, and open questions.
4. `design` reads the product brief and creates `design-brief.md`.
   - Work screen by screen. The user approves layout, components, content, states, responsive behavior, accessibility, and visual tokens.
   - If a Figma URL and compatible Figma tool are available, treat Figma as the UI source of truth. Never assume a Figma connection or write permission. Ask before a canvas write.
5. `stack` reads the product and design briefs and creates `technical-foundation.md`.
   - Capture or recommend, then get confirmation for: runtime/framework, data/auth, integration constraints, test strategy, CI, hosting, budget, and deployment target.
   - Deployment constraints are selected here; no deployment runs here.
6. `plan` reads all prior artifacts and creates `implementation-plan.md`.
   - Each phase must state scope, dependencies, expected files/areas, test, and acceptance criterion.
7. `bootstrap` reads the confirmed technical foundation and creates or prepares the selected application workspace. Preserve workflow artifacts and stop on scaffolding failure.
8. `implement` completes exactly one approved plan phase at a time, with focused tests and an updated progress record.
9. `verify` creates `verification.md` with concrete test/build/browser evidence against acceptance criteria.
10. `deploy` reads verification and deployment decisions, asks for explicit confirmation before external changes, deploys only the approved target, and records the deployed URL/revision and health evidence in `deployment.md`.

## Full-interview orchestration

`interview` is the single entry point for a new project. It conducts the complete discovery, product, design, technical, execution, and deployment-decision interview; writes a complete `workflow-input.md`; then hands off to autopilot. It must not create application code until the input explicitly authorizes bootstrap and implementation. It may drive the implementation and verification loop, and may auto-deploy only an exact authorized test or staging target. Production, a mismatch, a missing field, or a new paid service always require fresh confirmation immediately before an external deployment.


## Brief-first autopilot

`autopilot` is an orchestration mode, not an additional lifecycle stage. It reads a prepared `workflow-input.md` and executes `start` through `plan` in order, producing the same artifacts and validations as the individual stages. Treat literal answers in that file as user input; do not repeat questions that it answers.

- Default input path: `context/projects/<project-id>/workflow-input.md`; a reusable template lives at `context/templates/workflow-input.md`.
- Stop only when required information is missing, contradictory, or needs an unavailable tool. Record the exact blocker and required answer in `autopilot-log.md`.
- `scope: planning` ends after `plan`. `scope: through-verify` may continue through bootstrap, implementation, and verification only with the documented execution authorizations. `scope: through-deploy` may auto-deploy only an exact authorized `test` or `staging` target; production, mismatches, missing fields, or a new paid service require fresh, in-conversation confirmation.
- Write `context/projects/<project-id>/autopilot-log.md` with the input path, completed stages, artifact checks, blockers, and any permission boundary. Do not store secrets.


## State rules

- Each stage reads its upstream artifacts and writes its own artifact before reporting completion.
- Never treat chat history as a replacement for a missing artifact.
- A product brief change invalidates design, stack, plan, verification, and deployment review.
- A design change invalidates stack, plan, verification, and deployment review.
- A technical-foundation change invalidates plan, bootstrap, verification, and deployment review.
- Do not deploy without a successful, current verification artifact and explicit approval.
- To reopen work on a deployed app, obtain approval for the fix phase, update the plan/progress, set `intake.md` to `implementing`, and mark affected verification and deployment evidence stale; reuse the existing workspace.
- Stop after each normal stage with a review summary and the next command. In `autopilot` mode, continue only while the prepared input covers the next stage and its configured scope permits it.

## Artifact layout

```text
context/projects/<project-id>/
  intake.md
  research.md
  product-brief.md
  design-brief.md
  technical-foundation.md
  implementation-plan.md
  progress.md
  verification.md
  deployment.md
  workflow-input.md (optional source document)
  interview.md (only when full interview runs)
  autopilot-log.md (only when autopilot runs)
```

## Compatibility notes

Use this skill's procedure as the source of truth when a host does not recognize project-local slash commands. The host-specific skills under `.hermes/skills/` are optional Hermes adapters; they do not define the workflow's artifacts or lifecycle.

## Verification

Before completing a stage, check that its output file exists, identifies the same `project_id`, includes all required sections, and records its status. Never claim an external action succeeded without reading back its target state.
