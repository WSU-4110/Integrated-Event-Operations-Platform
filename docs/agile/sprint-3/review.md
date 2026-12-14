# Sprint 3 review

- **Date:** December 14, 2026
- **Attendees and stakeholders:** Mohammad Altiwainy, Tahmid Ambia, Tajwar Khan, Arian Azad and Sammy Moussa, on the team's Zoom call. The review was held while recording the Presentation 4 demo video, which shows each item below working.

Prepared 2026-12-13 from GitHub and updated on December 14 with the status at the deadline.

## Sprint goal

Finish the post-event features (feedback, data export, summary reporting, and configuring a future event), add unit tests, and close out BuilderWars 2026.

**Result: mostly met.** Post-event feedback (FR-15), data export (FR-16), the event and sponsor summary (FR-17) and event configuration (FR-18) are on `main`, every member's unit tests are merged, and CI runs all of them. Not done: the Discord side of FR-18 and the post-event wrap-up (#102). The [burndown explanation](burndown.md) covers why the work came late.

## Demonstrated

Live site: https://builderwars.dev (admin: https://builderwars.dev/admin)

| Item | What to show | Issue | Status | Accepted? |
| --- | --- | --- | --- | --- |
| Post-event feedback | Organizers open and close feedback; a checked-in attendee sends one response with required ratings; an organizer can reopen one response | [#16](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/16) | Merged ([PR #117](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/117) API, [PR #119](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/119) form) | Yes, shown in the demo video |
| Data export | Dashboard CSV export with filters (class, Discord verification, check-in, team status), column selection, and the event ID and export time in the file; invalid filters and fields are refused | [#17](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/17) | Merged ([PR #90](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/90)) | Yes, shown in the demo video |
| Event and sponsor summary | Organizer-only totals for registration, access, Discord verification, attendance and feedback ratings; anonymous feedback import with organizer approval; aggregate CSV and a print view; no participant identifiers or written feedback | [#18](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/18) | Merged ([PR #110](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/110)) | Yes, shown in the demo video |
| Event configuration | Create an event; edit its name, dates, location and Discord IDs; open or close registration; choose the status new sign-ups start in; copy an event's announcements, resources and schedule into a new event as unpublished drafts, never its registrations | [#19](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/19) | Merged ([PR #103](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/103)) | Yes, shown in the demo video |
| `/admin stats` in Discord | Registered, verified, checked-in and waitlisted counts, teams, and workshop fill, for organizers | [#19](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/19) (Discord side) | Merged into the `Discord-Bot` branch ([PR #112](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/112)) | Yes |
| Unit tests and CI | Each member's unit tests; the `CI / test` check running the API tests and the Discord bot's unit tests on every PR | [#100](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/100) | All 5 merged ([#97](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/97), [#99](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/99), [#106](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/106), [#107](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/107), [#109](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/109)); CI in [#105](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/105) | Yes |
| Code review | Tahmid's review of PR #103: eight comments, a fix for each, and a reply on each | — | Done | Yes |
| Agile records | Sprint 3 planning, scrum notes, burndown explanation, retrospective, UML | [#101](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/101) | Merged ([#104](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/104), [#113](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/113), [#114](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/114), [#116](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/116), [#118](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/118), [#120](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/120)) | Yes |

## Sprint 3 issues

| Issue | Owner | Status |
| --- | --- | --- |
| [#16](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/16) FR-15 Submit post-event feedback | Tajwar | Closed ([PR #117](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/117), [PR #119](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/119)) |
| [#17](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/17) FR-16 Export participant and attendance data | Sammy | Closed ([PR #90](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/90)) |
| [#18](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/18) FR-17 Generate feedback and sponsor summary | Arian | Closed ([PR #110](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/110)) |
| [#19](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/19) FR-18 Configure a future hackathon event | Mohammad, Tahmid | Website part merged ([PR #103](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/103)); the bot using each event's role and channel was not started and moves to the product backlog |
| [#100](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/100) Unit tests for Assignment 5 | Everyone | All 5 merged |
| [#101](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/101) Sprint 3 Scrum records and UML update | Mohammad | Done |
| [#102](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/102) Post-event wrap-up for BuilderWars 2026 | Mohammad, Tajwar | Not done; moves to the product backlog |

## Feedback received

No outside stakeholders attended. The team agreed each item above worked as shown in the demo video; the instructor's feedback comes at the final demonstration on December 15.

## Moving to the product backlog

Sprint 3 is the last sprint. These go to the product backlog with a hand-off note (what's done, what's left, where the code is), so the next BuilderWars can pick them up:

- The Discord part of [#19](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/19): the bot reads each event's role and channel instead of fixed ones
- [#102](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/102) post-event wrap-up
- Branch protection on `main` (one approval and a green `CI / test` check), from the [retrospective](retrospective.md)
