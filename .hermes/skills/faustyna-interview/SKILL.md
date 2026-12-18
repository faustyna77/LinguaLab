---
name: faustyna-interview
description: Run one complete product interview, generate a complete workflow input, and orchestrate the Faustyna workflow to deployment approval.
disable-model-invocation: true
---
# /faustyna-interview — one entry point for a full product workflow

This is the single entry point for a new project. It runs a complete, structured interview once, converts the answers into a complete Markdown input contract, and then invokes the normal Faustyna workflow through autopilot. It is an orchestrator, not an additional lifecycle stage.

## Prerequisites

- `project-id` must be a unique kebab-case identifier.
- Refuse to overwrite an existing `context/projects/<project-id>/` unless its existing `workflow-input.md` is explicitly being resumed and the user confirms that it remains current.
- Read `.agents/skills/faustyna-workflow/SKILL.md` and `.claude/skills/faustyna-autopilot/SKILL.md` before beginning.

## Complete interview

Ask grouped questions and record literal answers. Do not ask a question that a prior answer already resolves. The interview is complete only when every required section below has a concrete answer or an explicit `not-applicable` / `null` value:

1. **Source and premise** — whether there is an inspiration URL; initial intent; product premise; target user; problem; current alternative and its cost; domain decision.
2. **MVP** — first end-to-end user flow; testable functional requirements; non-goals; adapted patterns and deliberate differences when inspiration is used.
3. **Design** — required screens and navigation; components; loading, error, empty, success and permission states; responsive and accessibility requirements; visual direction or literal Figma URL.
4. **Technical foundation** — frontend/runtime; backend/API/background work; data/auth/files/integrations; test commands and quality gates; CI/CD/monitoring; hosting, region, budget, deployment target.
5. **Execution and constraints** — scope (`through-deploy` is the default recommendation); application workspace; whether bootstrap and implementation are authorized; deployment environment; auto-deploy choice; exact provider, project, branch, region, cost limit, expected URL, mismatch policy; deadline, legal/privacy constraints, budget limits, and known open questions.

Do not accept placeholders, vague requirements such as “modern UI,” secrets, credentials, or a missing deployment decision for `through-deploy`. When an answer is absent, ask the smallest next question. If an external service needs credentials, instruct the user to authorize through the host mechanism; do not request secrets in chat.

## Output contract

Create `context/projects/<project-id>/workflow-input.md` with this exact structure:

```markdown
# Faustyna workflow input

## Source

## Product and user

## MVP

## Design

## Technical foundation

## Autopilot scope

## Execution authorization

## Open questions and constraints
```

Populate every section with the confirmed answers. Set `scope: through-deploy` when the user authorizes coding through verification and intends deployment; otherwise record the selected narrower scope. Write `bootstrap: yes` and `implementation: yes` only after explicit interview answers. For automatic deployment, write `auto_deploy: yes` only for an exact `test` or `staging` target with provider, project, branch, region, cost limit, expected URL, and `on_deployment_mismatch: stop`. Production always requires current confirmation in the conversation.

Also create `context/projects/<project-id>/interview.md` with the same project ID, date, question groups, literal answers, unresolved items, and the completion decision. It is evidence of the interview; `workflow-input.md` is the source document for autopilot.

## Handoff and execution loop

1. Verify that `workflow-input.md` is complete and contains no unresolved required item for the selected scope.
2. Invoke `/faustyna-autopilot <project-id> context/projects/<project-id>/workflow-input.md`.
3. Autopilot creates the usual stage artifacts in order: intake, research, product brief, design brief, technical foundation, plan, bootstrap record, progress, verification, and deployment record.
4. For `through-deploy`, it continues through bootstrap, every implementation phase, tests, and verification. On a failed test or acceptance gate, return to the relevant approved implementation phase, fix the root cause, update progress, and repeat verification. Do not skip a failed gate.
5. Before deploy, compare the real target against the deployment authorization. If it is an exact `test` or `staging` match with `auto_deploy: yes`, deploy without another question. Otherwise show the actual provider, region, cost, repository/branch, action, and expected URL; production, a mismatch, a missing field, or a new paid service require fresh explicit confirmation in the current conversation.
6. After deploy, read back platform status and the deployed URL, write `deployment.md`, update `autopilot-log.md`, and report the final verified state.

## Verification

Before reporting interview completion, read back `workflow-input.md` and `interview.md`; check the project ID, all required headings, scope, authorizations, completeness, and absence of secrets. Before declaring the whole workflow complete, require successful current verification evidence and read back the deployment target state.