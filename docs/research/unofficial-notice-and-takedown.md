# Unofficial-fan-project notice and takedown page (ipl-sim)

Research date: 2026-12-17. Scope: a free, public, unofficial fan game using real IPL franchise and cricketer names as text only, hosted from India (Cloudflare). Not legal advice. An Indian IP lawyer should review the notice, the takedown page and the data-pack swap plan before a public launch (see `docs/adr/0001-real-names-as-text-only-in-a-separable-data-pack.md`). Primary sources only; where I could only reach a secondary source, it is labelled. Some pages were read through a summarising fetch tool, so quotes should be re-checked on the page before they go in any public text.

## Summary

- The IPL site's terms (operated by the BCCI) claim all marks and names and say use needs prior written permission. No fan-use or brand policy was found on iplt20.com or bcci.tv.
- The IT Rules 2021 (as updated 10.02.2026) say a service that is an "intermediary" must publish its terms and a named Grievance Officer with contact details. Timelines were tightened in Feb 2026 (see below). Whether a small free game counts as an intermediary is uncertain.
- Copyright Act s.52(1)(c) and Copyright Rules r.75 give the usual written-complaint shape: identify the work, ownership, location, undertaking to sue; 36 hours to act and 21 days unless a court order follows. Names alone are probably not copyright, so this is a model for the page, not a certain duty.
- Delhi High Court orders protect cricketers' names against unauthorised commercial use (merchandise, deepfakes). Free text-only use in a game is not clearly covered either way.
- Recommended: a short footer notice on every screen plus a `/takedown` page with a named contact and a data-pack-swap statement (wording below).

## 1. What the IPL, BCCI and franchises publish

- IPL Terms and Conditions (https://www.iplt20.com/terms-and-conditions): the site is "owned and operated by the Board of Control for Cricket in India". Trademarks and trade names are claimed as the BCCI's, and use needs prior written permission: "No use of these may be made for any purpose whatsoever".
- Same page: users must not post content that "infringes any patent, trademark, copyright or other proprietary rights"; the BCCI is to be indemnified for third-party IP claims arising from a user's use of marks.
- Same page: infringement notices go to office@bcci.tv, and takedown requests need "a court order from a competent court or other lawful order". This is about notices sent to the BCCI, not a fan-use rule.
- Same page: it names a "designated grievance officer of the BCCI" at office@bcci.tv, with no individual named.
- IPL footer (https://www.iplt20.com/): lists Privacy Policy, Terms, Image Use Terms (https://www.iplt20.com/image-use-terms), and says "© IPL 2026. All rights reserved." No trademark, brand or fan-content policy is linked. The Image Use Terms page text was not readable in my fetch (navigation only); contact shown is office@bcci.tv, Wankhede Stadium, Mumbai.
- BCCI terms (https://www.bcci.tv/terms-of-use) returned 404. Not found.
- Franchises: not checked individually (ten sites). No franchise fan or brand policy was confirmed. Do not assume any franchise permits name use.

Reading: the published position is "all rights reserved, permission required". There is no published fan-use licence to rely on, so the project rests on the unofficial notice, text-only use and quick removal, not on permission.

## 2. India's IT Rules 2021 and IT Act s.79

Source for rule text: consolidated rules, "updated as on 10.02.2026" (MIB-hosted PDF, https://www.mib.gov.in/sites/default/files/2026-05/it-rules-2021-2.pdf). The MeitY copies returned 403 to my fetcher, and the IT Act text on indiacode.gov.in and legislative.gov.in did not load. So s.79 itself is NOT confirmed from the statute here.

Confirmed from the rules:
- Rule 3(2)(a): the intermediary "shall prominently publish" on its website "the name of the Grievance Officer and his contact details" and how to make a complaint. The Officer must "acknowledge the complaint within twenty-four hours" and resolve it within seven days (this was fifteen days until G.S.R. 120(E), 10.02.2026).
- Rule 3(2)(a) proviso: complaints asking to remove content under rule 3(1)(b) (other than sub-clauses (i), (iv) and (xi)) are to be resolved within thirty-six hours (was seventy-two). Sub-clause (iv), infringement of "patent, trademark, copyright or other proprietary rights", is excluded from this fast track.
- Rule 3(1)(b): terms must tell users not to share content that "infringes any patent, trademark, copyright or other proprietary rights". Rule 3(1)(a): terms and privacy policy must be published prominently.
- Rule 3(1)(d): on a court order or a reasoned notice from an authorised government officer, unlawful content must come down within three hours (was thirty-six), per the 10.02.2026 amendment.
- Rule 3A: a complainant unhappy with the Officer's decision may appeal to the Grievance Appellate Committee within thirty days.
- Online games: the rules define "online game" and "online gaming intermediary" (rule 2(1)(qa), (qb)) and "online real money game" as one where a user "makes a deposit in cash or kind with the expectation of earning winnings". This game takes no deposits, but the rules treat any intermediary giving access to an online game as an "online gaming intermediary". Which duties then apply is not confirmed.

Scope (uncertain): "intermediary" is defined in the IT Act s.2(1)(w) (not read). Whether a game that hosts user activity (Lobbies, nicknames, chat if any) is an intermediary, and whether rule 3 duties apply to a small non-commercial one, is a legal question I could not settle from primary text. The significant social media thresholds do not apply to a small service, but rule 3 duties are not limited to large ones. Safest assumption: act as if rule 3(1)(a)/(b) and 3(2)(a) apply, since publishing terms and a Grievance Officer is cheap.

Not confirmed: the exact wording of IT Act s.79 (safe harbour tied to "actual knowledge" and due diligence), and whether a game that hosts no user-generated content is an intermediary at all.

## 3. Content of a good takedown or contact page

Model: Copyright Act s.52(1)(c) proviso and Copyright Rules 2013 r.75 (the Indian statutory notice-and-takedown). The statute and rules were not reachable on the official sites (certificate error on copyright.gov.in; indiacode redirected), so this part is from secondary summaries: https://wilmap.stanford.edu/node/29568 and https://www.taxclue.in/blog/rule-75-copyright-rules-2013-complaint-about-transient-or-incidental-storage-of-works/. Re-check against the Gazette text.
- Written complaint from the owner (or exclusive licensee).
- Complaint particulars: description of the work; proof of ownership; why the copy infringes and no s.52 exception applies; location of the material; uploader details if known; undertaking to go to court and produce the order within 21 days.
- Response: act within 36 hours if satisfied; access stays restricted up to 21 days or until a court order; show a notice with reasons; may restore if no order arrives; need not answer repeat notices on the same work and location.
- From the IT Rules: publish a named Grievance Officer and contact details; acknowledge within 24 hours; resolve within the rule 3(2)(a) period; mention the appeal route.
- Names are probably not a copyrighted "work", so a trade mark or personality-rights complainant will not fit r.75 exactly. The page should accept those complaints too and say what to include.

## 4. Real player names as text (personality and publicity rights)

- Delhi High Court, Yuvraj Singh v. Ashok Kumar & Ors, CS(COMM) 796/2026, order of 29.07.2026 (https://delhihighcourt.nic.in/app/showlogo/1785475204_8ff6b3f6cbcdcf03_jis_7962026.pdf/2026, read in full text): the Court says it has "consistently held" that unauthorised use of a name or image for commercial purposes infringes personality rights, and restrained use of his name, image, voice and likeness "for any commercial and/or personal gain", including through AI and deepfakes. It cites Anil Kapoor, Sunil Gavaskar and R. Rajagopal v. State of T.N. (1994) 6 SCC 632.
- The cases reported (Gavaskar Dec 2025, Gambhir, Yuvraj Singh, Abhishek Sharma 2026) concern merchandise, deepfakes and impersonation. Secondary reports only (e.g. https://www.barandbench.com/news/in-cricketer-abhishek-sharmas-case-delhi-high-court-flags-challenges-in-adjudicating-personality-rights-suits) say the Abhishek Sharma decree is limited so as not to restrain acts that do not violate his rights. Not read in full.
- Takeaways for the notice: no photos, voices or likenesses (already ADR 0001); no merchandise, ads or sponsorship; do not suggest a player endorses the game; do not charge or sell anything on the back of names. The "no endorsement" line matters most. Whether free, text-only, game-stat use is a violation is not decided by anything I read.

## Recommended notice wording

Footer on every screen (short, plain text, always visible, not hidden behind a menu):

> Unofficial fan project. Not affiliated with, endorsed by or connected to the IPL, the BCCI or any franchise or player. Names are used as text only. [Takedown and contact](/takedown)

Takedown page outline (`/takedown`):
1. Heading and plain statement: free, unofficial fan game; no logos, photos or likenesses; not affiliated with or endorsed by the IPL, BCCI, any franchise or any player; all names belong to their owners.
2. Data-pack statement: "Real names live in a separate data pack. On a valid request we can replace any or all of them with fictional names, or remove the pack, without changing the game."
3. Contact: named Grievance Officer (a person, not a role alone), a monitored email address, optional postal address in India. State that nothing here is a waiver of rights.
4. What to include: your name and relationship to the rights holder; the name, mark or content concerned; where it appears (screen, URL, data-pack entry); what you claim (trade mark, copyright, personality or publicity right, other) and basis; how to reach you; a statement that you believe the complaint is accurate and made in good faith.
5. Our commitments: acknowledge within 24 hours; act on a complete complaint about a name within a stated short period (the project should choose; 36 hours matches the rule 3(2)(a) fast track and r.75); swap or remove the named entry, or the pack, and tell the complainant; compliance with a court order or lawful government direction as the law requires.
6. Appeal and escalation: reply to the Officer; mention that India's rules provide an appeal to the Grievance Appellate Committee (rule 3A) if a complainant is unhappy.
7. Last updated date; link to terms and privacy (rule 3(1)(a)); a line that users must not upload content that infringes others' rights (rule 3(1)(b)) if user-entered text exists.

## Not confirmed

- The text of IT Act s.79 and s.2(1)(w) from an official source (indiacode and legislative.gov.in did not load).
- Whether this game is an "intermediary" or an "online gaming intermediary", and which rule 3 and 4 duties apply.
- Exact wording of Copyright Act s.52(1)(c) and Rule 75 from copyright.gov.in or the Gazette (certificate error; secondary summaries used).
- Any trade mark, brand or fan-content policy of the IPL, BCCI or any of the ten franchises. The BCCI terms page 404ed; the IPL Image Use Terms did not render.
- Whether text-only, free, non-commercial use of real names in a game infringes trade mark or personality rights in India; no Delhi High Court order read addresses this.
- Whether the IT Rules timelines (7 days, 36 hours, 3 hours) stay as of launch, since they changed on 10.02.2026.
- The Trade Marks Act 1999 (s.29, s.30 fair use) was not reviewed.
