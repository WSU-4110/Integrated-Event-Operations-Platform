# Sprint 3 review

- **Date:** _to fill in_
- **Attendees and stakeholders:** _to fill in_

Prepared 2026-12-13 from GitHub. Rows marked _pending_ are updated before the December 14 deadline. "Accepted?" and the feedback section are for the team to fill in during the review.

## Sprint goal

Finish the post-event features (feedback, data export, summary reporting, and configuring a future event), add unit tests, and close out BuilderWars 2026.

**Result: partly met.** Data export (FR-16) and every member's unit tests are on `main`, and CI runs all of them. The summary (FR-17) and event configuration (FR-18) are built and in review. Post-event feedback (FR-15) and the post-event wrap-up were not started. The [burndown explanation](burndown.md) covers why the work came late.

## Demonstrated

Live site: https://builderwars.dev (admin: https://builderwars.dev/admin)

| Item | What to show | Issue | Status | Accepted? |
| --- | --- | --- | --- | --- |
| Data export | Dashboard CSV export with filters (class, Discord verification, check-in, team status), column selection, and the event ID and export time in the file; invalid filters and fields are refused | [#17](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/17) | Merged ([PR #90](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/90)) | |
| Event and sponsor summary | Organizer-only totals for registration, access, Discord verification, attendance and feedback ratings; anonymous feedback import with organizer approval; aggregate CSV and a print view; no participant identifiers or written feedback | [#18](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/18) | In review ([PR #110](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/110)) _pending_ | |
| Event configuration | Create an event; edit its name, dates, location and Discord IDs; open or close registration; choose the status new sign-ups start in; copy an event's announcements, resources and schedule into a new event as unpublished drafts, never its registrations | [#19](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/19) | Review fixes pushed, waiting for re-approval ([PR #103](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/103)) _pending_ | |
| `/admin stats` in Discord | Registered, verified, checked-in and waitlisted counts, teams, and workshop fill, for organizers | [#19](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/19) (Discord side) | In review ([PR #112](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/112)) _pending_ | |
| Unit tests and CI | Each member's unit tests; the `CI / test` check running the API tests and the Discord bot's unit tests on every PR | [#100](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/100) | 4 of 5 merged ([#97](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/97), [#99](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/99), [#106](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/106), [#109](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/109)); Arian's [#107](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/107) in review _pending_; CI in [#105](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/105) | |
| Code review | Tahmid's review of PR #103: eight comments, a fix for each, and a reply on each | — | Done | |
| Agile records | Sprint 3 planning, scrum notes, burndown explanation, retrospective draft | [#101](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/101) | Planning, scrum notes and burndown merged ([#104](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/104), [#113](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/113)); retrospective in [#114](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/114); UML update _pending_ | |

## Sprint 3 issues

| Issue | Owner | Status |
| --- | --- | --- |
| [#16](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/16) FR-15 Submit post-event feedback | Tajwar | Not started. FR-17's anonymous feedback import covers the summary for now. _pending_ |
| [#17](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/17) FR-16 Export participant and attendance data | Sammy | Closed ([PR #90](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/90)) |
| [#18](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/18) FR-17 Generate feedback and sponsor summary | Arian | In review ([PR #110](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/110)) _pending_ |
| [#19](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/19) FR-18 Configure a future hackathon event | Mohammad, Tahmid | API in review ([PR #103](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/103)); the bot using each event's role and channel is not started _pending_ |
| [#100](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/100) Unit tests for Assignment 5 | Everyone | 4 of 5 merged _pending_ |
| [#101](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/101) Sprint 3 Scrum records and UML update | Mohammad | Records done or in review; UML _pending_ |
| [#102](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/102) Post-event wrap-up for BuilderWars 2026 | Mohammad, Tajwar | Not started _pending_ |

## Feedback received

_To fill in during the review._

## Moving to the product backlog

Sprint 3 is the last sprint. Anything still open at the deadline goes to the product backlog with a hand-off note (what's done, what's left, where the code is), so the next BuilderWars can pick it up. Proposed, team to confirm:

- [#16](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/16) FR-15 participant feedback form, if not started by the deadline
- The Discord part of [#19](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/19): the bot reads each event's role and channel instead of fixed ones
- [#102](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/102) post-event wrap-up
- Branch protection on `main` (one approval and a green `CI / test` check), from the [retrospective](retrospective.md)
