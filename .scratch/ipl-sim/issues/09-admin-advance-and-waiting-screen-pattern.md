# 09: Admin advance and waiting-screen pattern

**What to build:** The reusable pattern every Phase ends with: the Admin's advance control, the 'waiting for Admin' screen for everyone else, and the Deadline countdown component that respects the Standard or Relaxed setting.

**Blocked by:**
- 08: Home and Lobby screens

**Status:** done

**Parent:** the spec in the same folder.

- [x] Only the Admin can advance; others see a waiting state that says what comes next
- [x] The advance control states which Phase it leads to and is disabled when the rules say it must wait (for example, a human has not yet Locked)
- [x] The Deadline countdown shows the correct time for Standard and Relaxed and is announced politely, not constantly, to assistive technology
- [x] Deadlines never advance the Phase by themselves
