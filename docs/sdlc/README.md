# SDLC docs

Each folder here is one ticket. The documents are the single source of truth for the ticket: AI drafts them, people decide and sign. They are versioned with the code.

| Stage     | Command               | Writes                                                     | Gate (signed by a person) |
| --------- | --------------------- | ---------------------------------------------------------- | ------------------------- |
| Knowledge | `/devkit:knowledge`   | `KNOWLEDGE.md` (whole project)                             | —                         |
| Intake    | `/devkit:intake <ID>` | `brief.md`, `questions.md`                                 | lane confirmed            |
| Clarify   | `/devkit:clarify`     | `spec.md` (rules, stories, AC, screen states, error codes) | G1 Spec approved          |
| Design    | `/devkit:design`      | `design.md`, `plan.md`                                     | G2 Design approved        |
| Build     | `/devkit:build`       | code, tests, `build.md`                                    | G3 Dev quality            |
| Verify    | `/devkit:verify`      | `verify.md`                                                | G4 QA approved            |
| Release   | `/devkit:release`     | `release.md`                                               | G5 Go / No-go             |
| Retro     | `/devkit:retro`       | `retro.md`, `KNOWLEDGE.md` lessons                         | —                         |

Any time: `/devkit:flow` (where is each ticket, what is next), `/devkit:change` (requirement changed after G1), `/devkit:gate <G>` (collect evidence, then you sign).

Lanes: **fast** (bug fix, config, copy: brief + plan + verify, gate G3), **standard** (all stages and gates), **critical** (payments, auth, personal data, shared platform: adds `security.md` and a second approver on G2, G3, G5).

Rules: spec before code; AI never guesses (unknowns become questions, blocking ones block their gate); only people sign gates; every change after G1 is assessed and logged.
