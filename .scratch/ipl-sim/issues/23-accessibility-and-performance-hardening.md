# 23: Accessibility and performance hardening

**What to build:** A full pass over the finished UI: a WCAG 2.1 AA audit, keyboard-only play through every Phase, a screen-reader test script, and checks against the performance budgets.

**Blocked by:**
- 20: Awards

**Status:** ready-for-agent

**Parent:** the spec in the same folder.

- [ ] No WCAG 2.1 AA failures remain on any screen in an automated and a manual keyboard and screen-reader pass
- [ ] Reduced motion and the pausable announcements work on every screen
- [ ] Initial JavaScript is at or under 150 KB gzipped, LCP under 2.5 s, INP under 200 ms and CLS under 0.1 on the mid-range Android profile
- [ ] Remaining gaps, if any, are listed with owners
