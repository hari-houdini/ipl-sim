# 04: Design foundation and app shell

**What to build:** The dark-only visual foundation and the page shell that every screen uses: colour and type tokens, spacing scale, motion tokens, Franchise code chips (MI, CSK and so on, no logos or crests), focus styles, reduced-motion handling and a mobile-first layout that widens to a side-by-side match centre. An accessibility test harness is wired in so later screens inherit it.

**Blocked by:**
- 01: Walking skeleton on Astro and Cloudflare Workers

**Status:** done

**Parent:** the spec in the same folder.

- [x] All text meets WCAG 2.1 AA contrast on the dark palette and focus is always visible
- [x] Under reduced motion, animations are replaced by static state changes
- [x] The shell works at phone and desktop widths and the match-centre layout switches correctly
- [x] Franchise codes render with one accent per Franchise in our own palette
- [x] An automated accessibility check runs in the test suite against the shell
