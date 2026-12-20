---
order: 5
title: Kubernetes operations
role: Supporting the infra team
stack: [Kubernetes]
stat:
  label: Morning operations
  value: About 2 hours, now 30 to 60 minutes
summary: >-
  Day-to-day platform requests: alert triage, new namespaces, permission changes, and storage. I
  learned each operation by hand first, then wrote agent skills to carry the routine parts.
lesson: >-
  This was my first time doing the infra team’s work. Before, I was a user who only cared about how
  to deploy and how my own pods were doing. Even entry-level operations gave me a far more direct
  feel for Kubernetes, and for how infrastructure is governed in a large company.
---

- Wrote a chain of skills for alerts: one triages the alert emails, one investigates the problem
  read-only, and one handles the fix when action is needed. Triage alone went from 30 to 60
  minutes to about 15.
- Wrote skills for routine requests, such as creating a namespace with its storage and permissions.
- Scheduled them to run in the background, so I step in only where a decision needs me and spend
  the rest of my attention on more important work.
