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
- Ported changelogithub, which writes release notes, to Gitea, nearly from scratch. I gave Gitea the
  same interface as GitHub to smooth over their API differences, and cut what our runner couldn’t
  support. We still use it today.
- Brought Claude Code into CI to review pull requests, run security reviews, triage new issues, and
  answer ones we have seen before. It runs on our own model gateway, and so does Cisco’s
  skill-scanner, which checks our agent skills.
- Moved a legacy project from Drone to Gitea Actions and fixed what lint errors I could. It taught
  me to ask first how much upkeep a project still deserves.
- Keep our tooling current, checking what leading open source projects use first.
