---
order: 2
title: CI and quality gates
role: The team’s go-to for CI
stack: [Gitea Actions, golangci-lint, Oxc, ESLint, Ruff, Claude Code Action, Cisco Skill Scanner]
summary: >-
  Before AI tools took off, CI was what my team knew me for. I build the checks that guard every
  pull request, and every project on my team runs CI I helped set up.
---

- Built CI flows that gate pull request quality: tests, linting, and semantic checks on PR titles.
- Kept our projects on modern tooling, bringing in golangci-lint for Go, Oxc and ESLint for
  JavaScript and TypeScript, and Ruff for Python.
- Studied what leading open source projects use before adopting a tool, then made it run on our
  self-hosted Gitea Actions, forking and adapting it where it didn’t fit as is.
- Set up the CI workflows in our project templates, so every new project starts with the same
  checks, and rolled CI out across the team’s projects.
- When AI arrived, adapted Claude Code’s GitHub actions for code and security review, and Cisco’s
  skill-scanner for reviewing agent skills, all wired to our own model gateway.
- Helped build my team’s agent skills.
