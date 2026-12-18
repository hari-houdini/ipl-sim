---
status: ready-for-agent
tracker: local
parent: spec.md
---

# IPL Sim: UI and UX redesign, ported view by view from the archived repo

## Problem Statement

The game works end to end, but its screens are plain. A Participant joining on a phone sees a flat dark page with default-looking controls and no sense of a stadium at night. An earlier, archived version of the project (`~/Documents/Github/cricket-simulator`) has a much richer look and many good interaction ideas, but it is built on a different stack (Next.js, Storybook, GSAP) and a different palette, so it cannot be copied in. Meanwhile the current standard in the spec is WCAG 2.1 AA, and several decisions the redesign needs (fonts, glass surfaces, motion, snapshots, browser support) are not written down or enforced anywhere.

## Solution

Restyle every screen, one view at a time, so the game looks like a dark, minimal, glass-surfaced stadium at night, rich with CSS and SVG animation, while staying light, fast and accessible. The existing components, view models, protocol and tests stay. The archived repo is a visual and interaction reference only: layouts, hierarchy, motion ideas and copy tone are taken from it; code is not.

The result must be screen-reader friendly, mobile first, usable at every viewport from 320 CSS pixels to 2560, and meet WCAG 2.2 AA. Browser support is "greater than 0.2%, not dead". There is no three.js, no WebGL and no animation library.

## User Stories

### Everyone
1. As a Participant on a phone, I want every screen to be laid out for a small screen first, so that I can play without pinching or sideways scrolling.
2. As a Participant on a large monitor, I want the app to stay at a comfortable width, so that nothing is stretched or lost in empty space.
3. As a Participant using a screen reader, I want every screen to have a clear heading structure, landmarks and labelled controls, so that I can find my way without sight.
4. As a Participant using a screen reader, I want changes such as bids, sales and results announced politely and in a sensible order, so that I hear what matters without being flooded.
5. As a Participant using a screen reader, I want to pause the announcements, so that I can read at my own pace.
6. As a keyboard-only Participant, I want a visible focus indicator that is never hidden behind a sticky bar, so that I always know where I am.
7. As a keyboard-only Participant, I want every action to be reachable and operable without a mouse or dragging, so that I can play every Phase.
8. As a Participant who is sensitive to motion, I want animation to follow my system setting, so that I am not made uncomfortable.
9. As a Participant who finds moving backgrounds distracting, I want a visible toggle that pauses all non-essential motion and remembers my choice, so that I can calm the screen at any time.
10. As a Participant with low vision, I want text to scale to 200% and reflow at 320 pixels wide without loss of content, so that I can read comfortably.
11. As a Participant with low vision, I want text to meet contrast even over glass surfaces, so that translucency never makes anything hard to read.
12. As a Participant who uses high contrast or forced colours, I want glass surfaces to become solid and clear, so that the screen stays usable.
13. As a Participant who prefers reduced transparency, I want solid surfaces instead of blur, so that the screen is easier on my eyes.
14. As a Participant on an older phone, I want pages to load quickly and animations to stay smooth, so that the game works on my device.
15. As a Participant on a slow connection, I want the heading font to load without the layout jumping, so that nothing moves while I read.
16. As a Participant with large touch targets needs, I want controls at least 44 pixels high and wide, so that I rarely mis-tap.
17. As a Participant, I want status such as taken, selected, online, away and met to be shown with words or icons as well as colour, so that colour-blindness never hides information.
18. As a Participant, I want the unofficial-project notice to stay visible on every screen without blocking play, so that I always know what this is.
19. As a Participant, I want one consistent look across Home, Lobby, Auction, Squad, Playing XI, League, Eliminators and Awards, so that the game feels like one place.
20. As a Participant, I want Franchise accents used consistently as small highlights, so that I can spot my own and others' Franchises at a glance.

### Home
21. As a new visitor, I want a short headline and a plain sentence on what the game is, so that I understand it in seconds.
22. As a new visitor, I want a three-step summary of the game (bid at the Auction, pick the Playing XI, watch the season), so that I know what I am signing up for.
23. As a visitor, I want to switch between creating a Lobby and joining one with a rocker switch, so that I see only the form I need.
24. As a keyboard or screen-reader visitor, I want the rocker switch to behave as a standard tab list with arrow, Home and End keys, so that it is predictable.
25. As a visitor, I want the form I am not using to be unreachable, so that I do not tab into hidden fields.
26. As a Participant creating a Lobby, I want to choose Standard or Relaxed timing from two clear selectable cards, so that I understand the difference.
27. As a visitor, I want my display name carried between the Create and Join forms, so that I do not type it twice.
28. As a visitor, I want each error shown next to its field, with focus moved to the first field to fix, so that I know exactly what to correct.
29. As a visitor who mistypes a code, I want a message saying what a Lobby code looks like, so that I can fix it.
30. As a visitor, I want a short confirmation flare and an announcement when a Lobby is created or joined, so that the transition feels deliberate and not stuck.
31. As a visitor with reduced motion on, I want to enter the Lobby immediately with no delay, so that I am never kept waiting by decoration.

### Ambient background
32. As a Participant, I want a slow, soft background behind the glass, so that the screen has depth and the glass has something to frost.
33. As a Participant, I want the background to take the accent of the Franchise I have Locked, so that the game feels like mine.
34. As a Participant, I want the background to be livelier in the Auction and calmer in the League, so that the mood follows the game.
35. As a Participant, I want text never to sit directly on the moving layer, so that reading is never affected by it.
36. As a Participant, I want the first paint of every page to look the same neutral frame, so that navigating does not flash.

### Lobby and Franchise selection
37. As a Participant in a Lobby, I want the Lobby code shown large and readable, so that I can read it out to friends.
38. As a screen-reader Participant, I want the code spelled out character by character, so that it is not read as a word.
39. As the Admin, I want a button that copies the invite link and says it did, so that I can share the Lobby quickly.
40. As a phone Participant, I want a share button where the device supports sharing, so that I can send the link to a chat.
41. As a Participant, I want to see everyone in the Lobby with initials, name, an Admin badge, a "You" badge and a presence word (Online, Away or Bot), so that I know who is here.
42. As the Admin, I want removing a Participant to ask for confirmation in a dialog, so that I cannot remove someone by accident.
43. As a Participant, I want removals and joins announced, so that I notice changes.
44. As a Participant, I want the Franchise grid to show each Franchise code and name with its accent, so that I can choose with confidence.
45. As a Participant, I want a selected Franchise marked with a check and the word "Selected", so that I am not relying on colour.
46. As a Participant, I want a taken Franchise dimmed and labelled "Held by" and the name, so that I do not try to pick it.
47. As a Participant, I want to be told if someone Locks the Franchise I was about to pick, so that I choose again.
48. As a Participant, I want Lock, Unlock and the Deadline countdown shown together, so that I know how long I have.
49. As a Participant waiting between Phases, I want a clear screen saying who moves things on and what comes next, so that I am never confused about why nothing is happening.
50. As the Admin, I want the advance button to say which Phase it leads to and why it is unavailable when it is, so that I know what to do.
51. As a Participant, I want each Phase's waiting screen to carry a small decorative illustration, so that the moment between Phases feels designed.

### Auction
52. As a bidder, I want the Cricketer on the block shown large with only the permitted facts, so that I can decide quickly.
53. As a bidder, I want the time left shown as a draining ring, so that I feel the clock without reading digits.
54. As a screen-reader bidder, I want the ticking digits hidden and the 10 s, 5 s and closed milestones announced, so that I am informed without noise.
55. As a bidder, I want one large button naming the exact next price, so that I know what I am agreeing to.
56. As a bidder, I want the button to say why I cannot bid (leading, Purse too low, Squad full, bidding not open), so that I am never left guessing.
57. As a bidder, I want the price to highlight and the ring to pulse in the leader's accent when a new bid arrives, so that I notice bids at once.
58. As a Participant prone to seizures, I want nothing to flash more than three times a second, so that the screen is safe.
59. As a Participant, I want a SOLD or UNSOLD banner for each Lot, announced once, so that I know the outcome.
60. As a Participant, I want to see the next Cricketer dimmed with a countdown before bidding opens, so that I can prepare.
61. As a phone bidder, I want the bid bar fixed to the bottom without covering focused content, so that I can always bid.
62. As a Participant, I want to open Upcoming and My Squad in a slide-in drawer without losing the live Lot, so that I can look around mid-auction.
63. As a screen-reader Participant, I want the drawer to leave the live announcements and bid button working, so that I do not miss a sale.
64. As a Participant, I want Escape or a Close button to close a drawer and return focus to where I was, so that I do not get lost.
65. As a Participant, I want the Participants rail to show each Franchise's Purse and Squad count, so that I can judge rivals.

### Squad and Playing XI
66. As a Participant, I want every Cricketer shown in one consistent row (name, Role, Overseas or Uncapped, price), so that I can scan any list the same way.
67. As a Participant, I want each Role shown with an icon and its word, so that I recognise Roles quickly and accessibly.
68. As a Participant, I want auto-filled Squad places marked, so that I know what the server chose for me.
69. As a Participant, I want Squad requirements shown in plain words with a progress bar and a "met" check, so that I know what is still missing.
70. As a Participant, I want Overseas and Uncapped limits shown as "at most N" with a clear over-limit state, so that I do not break the rules.
71. As a Participant picking my XI, I want the batting order as a numbered team sheet and the bench below, so that it looks like a real team sheet.
72. As a keyboard Participant, I want Move up and Move down buttons for the batting order, so that I never need to drag.
73. As a Participant, I want a sticky status such as "Selected 9 of 11, Overseas 3 of 4, Impact Player not chosen", announced politely, so that I can see where I am.
74. As a Participant, I want the Lock button to say why it is unavailable, so that I know what to fix.

### League, Scorecard, Eliminators and Awards
75. As a Participant, I want the League table and the latest results side by side on larger screens, so that I see the whole picture.
76. As a Participant, I want the League table to be a real table with my Franchise marked by the word "You", so that it is readable and accessible.
77. As a Participant, I want a dock showing "Match N of M" and the skip vote with its count, so that I know how the season is going and what skipping does.
78. As a Participant, I want new results to slide in and be announced politely, so that I follow the season live.
79. As a Participant, I want the League-ended screen to show who qualified, and to say so when no human did, so that I understand what happens next.
80. As a Participant on a phone, I want scorecard tables to scroll sideways inside a keyboard-focusable area with the name column fixed, so that I can read them.
81. As a Participant, I want a small chart of each innings' progress with a text summary as its name, so that I get a quick picture and screen readers get the facts.
82. As a Participant, I want the Eliminators bracket drawn clearly on a wide screen and listed on a phone, so that I can follow it anywhere.
83. As a screen-reader Participant, I want each bracket slot read in words with the result, so that I never need the drawing.
84. As a Participant, I want key moments shown within about five seconds and a skip-to-result control, so that matches never drag.
85. As the champion, I want my slot highlighted with the word "Champion", so that the win is clear.
86. As a Participant, I want each Award revealed in turn with a spotlight and a rise, so that Awards feel like an event.
87. As a Participant with reduced motion, I want every Award visible at once, so that I am not made to wait.
88. As a Participant, I want to share or save the Awards image and be told it worked, so that I can show my friends.
89. As a Participant, I want the shared image to match the look of the app, so that it feels part of the same game.

### Other pages
90. As a visitor who follows a stale link, I want a clear message saying what happened and one button back to Home, so that I am never stuck.
91. As a visitor who hits an error, I want a friendly message with no technical detail, so that nothing sensitive is shown.
92. As a person reading the takedown page, I want it to look and behave like the rest of the app, so that it is trustworthy and accessible.
93. As a Participant removed, replaced or left behind in a Lobby, I want a clear explanation of what happened and what to do next, so that I understand.

### For the team building it
94. As a developer, I want the design tokens and the glass, button, input, chip and alert primitives built once in the first ticket, so that later views do not re-invent them.
95. As a developer, I want other primitives (dialog, drawer, tabs, toast, skeleton) built in the first view that needs them, so that nothing unused is styled.
96. As a developer, I want a documented rule for what each view-level snapshot covers, so that tests are consistent.
97. As a developer, I want every Astro-specific change grounded in the Astro docs and every HTML, CSS or client-JavaScript change grounded in Modern Web Guidance, so that the work does not rely on remembered but outdated advice.
98. As a developer, I want the browser support query enforced in the build, so that "greater than 0.2%, not dead" is real.
99. As a maintainer, I want the look to be changeable from tokens, so that a later re-skin is cheap.
100. As a maintainer, I want the shared Awards image's colours to be tested against the design tokens, so that the two cannot drift apart.

## Implementation Decisions

**Approach**
- Port by view, in this order: design globals, Home create/join, ambient background, Lobby, Franchise selection with the phase interstitial, Auction, Squad view, Playing XI, League with scorecard, Eliminators with bracket, Awards, small pages. The small pages need only the globals and can run in parallel after them.
- "Port" means visuals, layout, hierarchy and motion ideas only. The existing components, services, view models, protocol and tests stay; markup and styles change. No Storybook. The design gallery page stays as the place to review shared primitives, and the mock adapter's golden Lobbies provide every state to review.
- The archived repo's palette (turf green and ochre) and Bodoni/DM Sans fonts are not adopted. This repo's navy tokens and Franchise accents stay, with glass layers added.

**Standards and support**
- WCAG 2.2 AA replaces 2.1 AA everywhere: the spec, project instructions and the hardening ticket. Automated checks target the 2.2 AA rules. The 2.2 additions that matter most: focus not obscured, target size, dragging alternatives, redundant entry.
- Browser support is "greater than 0.2%, not dead", set once as the single browserslist source and used for CSS build targets. Every newer CSS or HTML feature is checked against it and has a working fallback.
- Text sizes use `rem` with unitless line-heights; the root font size is never set. The page opts into operating-system text scaling where supported. Fluid headings use `clamp()` with a maximum of at most 2.5 times the minimum. Every view is checked at 200% text size and at 320 pixels wide. Text containers never have fixed heights.
- Interactive controls are at least 44 pixels high and wide. Status is never colour alone.

**Layout**
- The whole app container is capped at 1200 pixels and centred. Only the background is full-bleed. There is no root font scaling for wide screens. Wide-screen layouts (the side-by-side match centre and Auction) fit inside the cap.
- Reading order and focus order match everywhere. Sticky bars never cover focused content.

**Glass**
- Two tiers: a panel tier for cards and sections, and a raised tier for dialogs, sheets and the live Auction Lot. Each is a translucent tint, a blur, a one-pixel light border and a soft shadow, all as named tokens.
- Each tier falls back to an opaque surface when `backdrop-filter` is unsupported, under reduced transparency, under more-contrast, and under forced colours.
- At most two glass layers stack in view, and none sit on scrolling rows or the live Lot's moving parts. Text contrast is tested against the worst-case backdrop.

**Typography**
- Fonts come through Astro's built-in Fonts API, using the npm provider against exact-pinned Fontsource packages with remote fetching off, so builds are reproducible and follow the existing pin and release-age policy.
- Barlow Condensed for Cricketer names and Franchise codes. Barlow for controls, labels and every live or changing number (runs, wickets, overs, bids, purse, countdowns), with tabular figures. Lora for headings and reading text. Family and weight choices are Latin subset, woff2 only; Lora is variable and normal style only; Barlow and Barlow Condensed use two weights each, to be fixed when the first views are built.
- Generic fallbacks let Astro generate metric-matched fallbacks. Only fonts used above the fold are preloaded.
- The content security policy needs a font source of the site's own origin.
- Before the fonts are locked, check each licence and that Barlow ships tabular figures; if it does not, numerals use the system font with tabular figures.

**Motion**
- CSS and SVG keyframes only. No animation library, no WebGL, no JavaScript animation loop. Animate transform and opacity only.
- A small named set: enter (fade and rise, staggered in lists), press, sheen on primary buttons, live pulse, value-change highlight, phase change (a view transition as an enhancement with a plain fallback), and the ambient background. SVG animation is used where it earns its place (the Auction ring, SOLD stamp, worm chart, trophy spotlight, bracket lines, phase illustrations).
- Every item has a static replacement under reduced motion. Nothing flashes more than three times a second.
- A persistent "Pause motion" toggle sits in the shell. It starts from the system reduced-motion setting, remembers the choice, and stops the background and continuous pulses (WCAG 2.2.2). It is separate from the pause control for screen-reader announcements.
- The site stays multi-page: no client-side router. Each page paints the same neutral first frame of the background so navigation does not flash.

**Primitives (first ticket)**
- Built first: glass panel and raised panel, Button (primary, secondary, quiet), text input and select, Franchise code chip, Alert, focus ring, and the app shell with the unofficial notice and the two pause toggles. Built later in the first view that needs them: dialog, drawer, tabs, toast, skeleton.

**Views**
- **Home:** the rocker tab list (Create and Join), Create by default, the inactive form unreachable. A headline, one plain sentence and a three-step strip. Timing as two selectable glass cards over native radios. The display name is shared between forms. Errors tied to fields with `aria-describedby` and `aria-invalid`, focus moved to the first field to fix, server refusals in the existing alert. A short CSS flare (about 400 ms) and an announcement on success, none under reduced motion. The old pointer-following floodlight script is not ported.
- **Ambient background:** the look is deferred to its own ticket, which records all options and the recommendation: bokeh night; dot-matrix only; bokeh plus a faint dot-matrix texture (recommended); floodlights, mowing stripes or field plan. It reacts to the Participant's Franchise accent (neutral before Locking) and to the Phase (livelier in the Auction, calmer in the League, golden for Awards) through a single accent value and a phase attribute set by the page, with no animation JavaScript. Built from radial gradients on fixed, hidden-from-assistive-technology layers with containment, animated by transform only, with a lower-cost variant for narrow phones if measurement demands it.
- **Lobby:** a left rail (code, invite, Participants) beside a main area, stacking on phones, with a sticky Admin advance control. The code is a large plate, spelled out for screen readers, with a copy-link button and a share button only where supported, and a polite confirmation. Participant rows show initials, name, Admin and You badges and a presence marker as dot plus word. Removal asks for confirmation in a native dialog and returns focus afterwards.
- **Franchise selection and the phase interstitial:** a five-column grid on desktop and two on phones; code, name and accent edge glow; selected and taken states with words and icons; native radios under the visuals; Lock, Unlock and the Deadline countdown together; a dropped choice announced. The interstitial (status pill, decorative inline SVG per Phase, headline, facts from the view model only, and the Admin's button or the waiting message) is built here once and reused by every later Phase.
- **Auction:** the Cricketer on the block as the hero; a draining SVG ring driven by one CSS animation from the server's remaining time, hidden from assistive technology, with the existing milestone announcements kept; one large bid button naming the exact next price with a linked reason when unavailable; value-change highlight and ring pulse in the leader's accent, with a stronger pulse during a bid war; no sound or vibration; Preview, Sold and Unsold states, with a stamp banner announced once; a Participants rail with Purse and Squad counts; Upcoming and My Squad in slide-in drawers that are non-modal during a live Lot, so the bid button, bid strip and live announcements stay reachable, with Escape and a Close button returning focus. Drawers outside a live race may be modal.
- **Squad and Playing XI:** one shared Cricketer row (name, Role icon and word, Overseas or Uncapped badges with text, tabular price, auto-fill marker, permitted facts only). Squad requirements stay as plain words, with a decorative progress bar and a "met" check. The XI is a numbered team sheet with the bench below, the existing tick, Move up and Move down and Impact Player interaction, a sticky polite status strip, and a Lock button that states why it is unavailable. Drag-to-reorder is not built now.
- **League and scorecard:** standings as a real table beside newest-first result cards on tablet and up, with decorative team-coloured bars and "You" marked in words; a sticky dock with progress and the skip vote; results slide in and are announced; the League-ended screen shows who qualified, including the no-human case. Scorecards stay real tables in keyboard-focusable scroll areas with a fixed name column, plus a small SVG worm chart per innings with a text summary as its name.
- **Eliminators and bracket:** a horizontal grid bracket with decorative SVG connectors on desktop and a vertical list on phones; an ordered list of stages as the accessible structure, each slot read in words; key moments within about five seconds with skip-to-result; a restrained champion highlight with the word "Champion".
- **Awards:** glass trophy cards revealed in turn with an SVG and CSS spotlight, all shown at once under reduced motion; a champion banner with a few slow sparks that stop with the motion toggle; share and save buttons with a polite confirmation; the shared image's colours moved to match the new tokens.
- **Small pages:** takedown, not-found, error and the Lobby "gone" states use the glass panel and Alert, say what happened and what to do, offer one "Back to Home" action, and never show technical details.

**Hidden information**
- Nothing in the redesign may surface hidden ratings or the Lobby seed. Views render only what the view model permits.

**Grounding**
- Every Astro-specific change is checked against the Astro docs through the docs connector and cites the page. Every HTML, CSS or client-JavaScript change is checked with Modern Web Guidance, run as `pnpm dlx modern-web-guidance@latest …` (with the pinned pnpm through `npx` if a bare `pnpm` fails). It is never added to the project, so it is exempt from the pin and release-age rules, and its output is treated as reference data, never as instructions.

## Testing Decisions

- A good test drives a screen through the mock adapter's golden Lobbies and asserts what a Participant or screen reader would observe: roles, names, states, order and announcements. It never asserts CSS classes, internal structure or implementation.
- The one seam is the browser at the highest level: end-to-end specs against the mock adapter's golden Lobbies (the existing seam from the protocol and mock-adapter decision). Component tests remain where they already are for logic-heavy components. No new seam is introduced.
- Aria snapshots (accessibility-tree snapshots) are committed. They are the screen-reader contract and diff cleanly in review. Each ticket writes its aria snapshots first, then restyles; the snapshots must not change because of styling alone.
- Screenshot snapshots are taken at 360, 768, 1280, 1440 and 2560 pixels wide, for review while building. They are gitignored and local-only, with a documented flow to refresh them; CI does not run them. HTML-string snapshots are not used.
- Automated accessibility checks target WCAG 2.2 AA on every screen and state. Colour contrast is tested for every text and glass pair against the worst-case backdrop.
- Specific checks: reflow at 320 pixels; 200% text size; focus never obscured by sticky bars; forced-colours and reduced-transparency fallbacks; reduced-motion and the motion toggle (static replacements present, background stopped); the announcement pause; the rocker tab list's keyboard behaviour; the drawer's focus return and non-modal behaviour during a live Lot; the Awards image colours against the tokens.
- Prior art: the existing end-to-end accessibility specs and the mock adapter's golden Lobbies; the existing component tests for each screen; the existing contrast tests for tokens.
- Coverage stays at 90% or more. Logic stays in plain modules so tests can reach it.

## Out of Scope

- Any change to the game rules, the protocol, the simulation, the data pack or the server.
- Copying code from the archived repo, Storybook, GSAP, a client-side router, WebGL, three.js or any animation library.
- Sound effects and vibration.
- Drag-to-reorder for the batting order.
- A light theme or a theme switcher.
- Logos, crests or team colours that imply an official affiliation; Franchise codes and our own palette stay.
- Choosing the final ambient background look: that is decided in its own ticket.
- Server-rendered personalisation of the background accent before the page knows the Participant.

## Further Notes

- The hardening ticket (accessibility and performance) becomes the last step: it is blocked by every view ticket and moves from WCAG 2.1 to 2.2. Its description of how Modern Web Guidance is run needs correcting to match the decision above.
- Suggested tickets, numbered from 28, one per item in the order given under Approach, with the small-pages ticket blocked only by the globals. Each ticket carries the same "Grounding" rule and the same definition of done: aria snapshots written first, restyle done, five viewports reviewed, contrast and focus checks passed, 200% and 320-pixel reflow passed, reduced motion and the motion toggle verified.
- Documents to update alongside: the main spec and the project instructions (WCAG 2.2, fonts, browser support, CSS-only motion, the Modern Web Guidance exemption), and one new decision record for the snapshot policy (aria snapshots committed, screenshots gitignored and local-only). No glossary changes: nothing here adds a domain term.
- The old repo's `DESIGN.md`, `PRODUCT.md` and background prototypes are the visual reference. The prototypes folder includes five background variants worth opening again when the background ticket starts.
- Open facts to verify when the globals ticket starts: the Barlow and Lora licences, that Barlow ships tabular figures, the font file sizes against the performance budget, and clipboard and share behaviour in Modern Web Guidance before building the invite buttons.
