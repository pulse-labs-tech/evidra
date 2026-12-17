---
ticket: STT-1
lane: standard
doc: gates
status: draft
---

# Gates · STT-1

AI collects evidence and proposes a result; only a person signs. Sign with `/devkit:gate <G>`, which asks you and records your name and date.

## G1 · Spec approved

Owner: Product Owner

- [ ] Every business rule (BR) has at least one acceptance criterion (AC)
- [ ] Every AC is Given/When/Then and measurable (no 'fast', 'nice', 'etc.')
- [ ] Every screen lists its states: loading, empty, error, offline, success (+ partial/permission where relevant)
- [ ] Error codes table covers every failure path in the flows
- [ ] No open BLOCKING G1 question in questions.md
- [ ] spec-reviewer findings are resolved or turned into questions

Evidence:

Signed: —

## G2 · Design approved

Owner: Tech Lead (+ backend for the API contract)

- [ ] Each significant decision has an ADR with the options considered
- [ ] API contract is complete and sourced; gaps are questions, not guesses
- [ ] Data model change has a migration and a rollback path (or 'none')
- [ ] NFR targets are set (performance, security, privacy, accessibility, observability)
- [ ] Implementation plan exists and code-reviewer MODE: PLAN said PROCEED
- [ ] No open BLOCKING G2 question

Evidence:

Signed: —

## G3 · Dev quality

Owner: Tech Lead

- [ ] Every plan step is done; scope matches the plan
- [ ] Each AC is covered by an automated test tagged <ID>:AC-nnn (or a recorded reason)
- [ ] All checks pass (test-runner STATUS: PASS)
- [ ] code-reviewer MODE: DIFF said APPROVE
- [ ] Spec-code drift: none, or resolved through a question / change request
- [ ] Self-test recorded, including what could not be tested

Evidence:

Signed: —

## G4 · QA approved

Owner: QA Lead

- [ ] Trace matrix: every AC maps to at least one test case
- [ ] Every AC passed, or its failure is accepted in writing
- [ ] No open Critical or High defect
- [ ] QA verdict written in verify.md

Evidence:

Signed: —

## G5 · Go / No-go

Owner: Product Owner (Ops holds rollback)

- [ ] Rollout plan with stages and the criteria to advance
- [ ] Rollback plan with trigger, steps, owner and time to roll back
- [ ] Monitoring: metrics, dashboards and alerts with thresholds
- [ ] Release notes written
- [ ] Every earlier gate signed

Evidence:

Signed: —
