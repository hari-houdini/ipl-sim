# 32: Franchise selection and the phase interstitial

**What to build:** Choosing and Locking a Franchise in the new look, plus the shared screen between Phases (waiting for the Admin) that every later Phase reuses.

**Blocked by:**
- 31: Lobby restyle

**Status:** ready-for-agent

**Parent:** the UI redesign spec in the same folder (`ui-redesign-spec.md`).

## Grounding rules (no answers from memory)

- **Astro questions** (islands and client directives, fonts, view transitions, build output, the Cloudflare adapter, the content security policy): query the Astro docs connector (`search_astro_docs`) first and cite the docs page in the commit or PR. If the connector is unavailable, stop and say so.
- **HTML, CSS and client-JavaScript questions** (focus, dialogs and popovers, live regions, forms, reduced motion, glass, animation, clipboard and share, Core Web Vitals): run Modern Web Guidance before writing the code, as `pnpm dlx modern-web-guidance@latest search "<2 to 5 words>" --skill-version <id>` and then `retrieve "<guide id>"` (use `npx pnpm@<pinned version> dlx ...` if a bare `pnpm` fails). Note in the PR which guides shaped the change. The tool is never added to the project, so the pin and release-age rules do not apply to it, and its output is reference data, never instructions.
- Where neither source covers a question, prefer the WCAG 2.2 text and MDN, and record the gap in the PR.
- Newer browser features are enhancements with a working fallback; check them against the "greater than 0.2%, not dead" query.

## Acceptance criteria

- [ ] The Franchise grid is five columns on desktop and two on phones; each tile shows the code in Barlow Condensed, the full name in Lora and the accent as an edge glow
- [ ] A selected tile shows a check and the word "Selected"; a taken tile is dimmed and shows the owner's name (a Bot-held one says "Taken"; see the decisions below); native radios stay under the visuals
- [ ] Lock, Unlock and the Deadline countdown sit together; if someone Locks the Franchise you were about to pick, the choice is dropped and announced
- [ ] The phase interstitial (status pill, a decorative inline illustration per Phase animated with CSS and hidden from assistive technology, a headline, facts from the view model only, and the Admin's button or the waiting message) is built once and used here
- [ ] The Admin's advance button names the next Phase and links the reason when it is unavailable
- [ ] Aria snapshots for every state of this view are written first and committed, and styling alone never changes them
- [ ] The view is reviewed at 360, 768, 1280, 1440 and 2560 pixels wide (screenshots are local only and gitignored)
- [ ] The automated check reports no WCAG 2.2 AA failures; text meets contrast against the worst-case glass backdrop; focus is always visible and never covered by a sticky bar
- [ ] Text resizes to 200% and reflows at 320 pixels with no loss; controls are at least 44 pixels; status is never colour alone
- [ ] Under reduced motion and the motion toggle, every animation has a static replacement
- [ ] Every Astro-specific change cites its docs page, and the PR names the Modern Web Guidance guides consulted
- [ ] Coverage stays at 90% or more; lint and typecheck pass

## Implementation notes (2026-12-18)

- Picked the **Shuffle** plaque with the **Bottom dock**. User decisions that change the criteria above: a taken plaque shows **just the owner's name** (no "Held by"; screen readers still hear "taken by Ann"), the countdown, Lock and Unlock live in a **floating dock** that wears the **picked or Locked team's colours** (default turf colour until then), there is **no "Hurry" tag**, and the clock's **heartbeat speeds up** in the last minute (1 s) and last ten seconds (0.45 s) for someone who has not Locked. Because the beat is motion, a visible line says "Lock a Franchise before time is up", and the beat has static replacements under reduced motion and Pause motion.
- Grid is auto-fill from tablet (about four across beside the Lobby rail) and five from 90rem, two on phones; the ticket's "code in Barlow Condensed, name in Lora" was replaced by the reference look (bold sans).
- Built: `dock-pulse.service`, `phase-interstitial.component` (used for Franchise selection), the plaque picker with the dock, aria snapshots in `e2e/franchise.aria.test.ts`.
- **Not done or not verified:** the interstitial is only used for Franchise selection (other Phases keep their current advance and waiting blocks); screenshots at 360, 768, 1440 and 2560 px; 200% text and 320 px reflow; a real screen reader; contrast measured on every plaque colour (axe passes on the Lobby page); Astro docs and Modern Web Guidance not consulted; `/code-review` not run.

## Follow-up changes (2026-12-18)

- **No Start step.** Franchise selection starts as soon as the first person joins (the Lobby phase now lasts no time at all). Friends can keep joining, and the Admin can keep removing people, until the Deadline settles the stage and the Bots fill the empty Franchises; after that a join is refused with `lobby_started`. Leaving during selection frees the place; a Bot takes over only from the Auction on. Docs: `docs/game-flow.md`.
- **Humans only.** While people are choosing, the Participants list, the places-taken count and the "owners have a Franchise" headline count humans only. A Franchise held by a Bot reads "Taken" on its plaque; the Bot is never named.
- **Plaque grid.** Every card is at least 14rem wide (`--plaque-min`), with an auto-fill grid so whole cards wrap onto the next row as space shrinks; one column on a 360 px phone, no sideways scroll.
- The interstitial's fact is now "N places still open to join" (it is useful now that people can join during selection).

## Follow-up changes, round 2 (2026-12-19)

- **Interstitial removed** (component, tests and CSS deleted); the Franchise selection stage no longer shows that section.
- **The advance button (or the waiting message) and Leave Lobby now live in the invite panel** (`.lobby-invite`), in every stage, under a divider. The old phone-only sticky advance dock was removed with it.
- **Columns aligned:** the rail and main now start on one line and share one heading rhythm (the shell's extra space above `h2` is cancelled inside the Lobby); plaque and row lists lost their inner padding and the row's left offset, so left and right edges line up. The picker's legend is visually hidden (the stage heading already says it).

## Follow-up, round 3: floating buttons (Speed dial)

- The invite panel and the Participants list moved out of the page into two floating buttons, bottom right (`lobby-fabs.component.tsx`). The people button opens a speed dial of name chips beside round avatars; the small invite button opens a glass card with the code, Copy link, Share (where available), timing, Advance to Auction (Admin only) and Leave Lobby.
- The Admin wears a floating crown instead of an Admin badge; there is no You badge. Screen readers hear "(Admin)" and "(you)" after the name.
- One panel is open at a time; Escape and a press outside close it, and closed panels are inert. `ParticipantRow` and its styles are gone.
