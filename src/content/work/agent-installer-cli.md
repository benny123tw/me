---
order: 1
title: AI agent installer CLI
role: Took over, now its owner
stack: [Go, Cobra, Bubble Tea, GoReleaser, golangci-lint, Gitea Actions]
stat:
  label: Adoption
  value: Required install for every employee
summary: >-
  A command-line tool that installs AI coding agents like Claude Code and Codex and signs people in
  to them, with one command or an interactive TUI, across all the network environments and platforms
  our people work on.
lesson: >-
  This was my first Go project, and it taught me that code is rarely the hard part. How you frame
  the problem, meet people’s needs, and communicate change matters far more.
---

I inherited it as an early-stage project used by a few teams after its original author moved on. My
first move was to rebuild its foundation without breaking a single feature: idiomatic Go project
structure, linting with golangci-lint, and automated releases with GoReleaser, wired into our
self-hosted Gitea workflows.

When it outgrew its hand-written command and flag parser, I replaced it with Cobra, keeping Bubble
Tea for the TUI. The refactor took about a sprint. Moving users to the new double-dash flags took
far more care:

1. **Accept both styles**

   Taught the existing parser to understand double-dash flags, so nothing broke for anyone.

2. **Talk before switching**

   Shared the change early and nudged people toward the new style in docs, help text, and
   conversations.

3. **Swap the engine quietly**

   Moved commands onto Cobra once people were ready. Most users never noticed the migration
   happened.

I also built its sign-in flow, the first integration with our team’s OAuth service. It opens the
browser when there is one, switches to a device code on servers without one, keeps tokens in the
system keychain, and refreshes them when they expire. I grouped the auth commands under one
namespace so new ones slot in cleanly. The tool is now adopted across the whole company, which means
every breaking change has to be earned.

I own the project end to end: planning, review, and every merge. The tools it installs are now
maintained by other teams, but their changes still come through my review. My team’s focus has
shifted to authentication, which is now the core of the tool.
