---
order: 2
title: CI and quality gates
role: The team’s go-to for CI
stack:
  - Gitea Actions
  - TypeScript
  - golangci-lint
  - Oxc
  - ESLint
  - Ruff
  - Trivy
  - Coverity
  - Claude Code Action
  - Cisco Skill Scanner
summary: >-
  Before AI tools took off, CI was what my team knew me for. I build the checks that guard every
  pull request, and every project on my team runs CI I helped set up.
lesson: >-
  Making a forked action work once is easy; keeping up with upstream is hard. So I leave the core
  alone and put our changes in a layer around it, and each sync brings fewer conflicts.
---

- Set up the CI in our project templates, so every new project starts with linting, tests, Trivy,
  Coverity, Claude Code, and a release flow.
- Rewrote a JavaScript pull request title check in TypeScript, by hand, before coding agents were up
  to it. Gitea lacked much of what the original needed, so I tested what our runner could do and
  built around that.
- Connected Claude Code’s review and security actions, and Cisco’s skill-scanner, to our own model
  gateway.
- Learned where Claude Code helps most in CI. Full reviews of every pull request were slow and used a
  lot of tokens, so now it mostly runs security reviews, triages new issues, and answers ones we
  have seen before.
- Moved a legacy project from Drone to Gitea Actions and fixed what lint errors I could. It taught
  me to ask first how much upkeep a project still deserves.
- Keep our tooling current, checking what leading open source projects use first.
