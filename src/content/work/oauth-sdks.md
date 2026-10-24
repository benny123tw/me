---
order: 2
title: OAuth SDKs
role: Built from scratch
stack: [Node.js, Go, Python, Java, OAuth 2.0]
summary: >-
  Client SDKs in four languages for our team’s new OAuth service, so other teams could move their
  services onto it.
lesson: >-
  In the rush to ship, I focused on the feature and missed the overall design. When we needed more
  authorization flows, they were hard to add without breaking the API. Urgent requests still need
  the right process, or the cost comes back later.
---

- Started from zero on a tight deadline, beginning with a user-delegation API that teams needed to
  migrate.
- Learned how OAuth really works by implementing its flows in Node.js, Go, Python, and Java.
- Now working with the team on an API review flow and SemVer versioning for every SDK release.
