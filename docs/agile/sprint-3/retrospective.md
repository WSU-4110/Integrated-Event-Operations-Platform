# Sprint 3 Retrospective

## 1. Date and Attendees

**Project:** Integrated Event Operations Platform
**Sprint:** November 18 – December 14, 2026
**Date:** _to fill in_
**Attendees:** _to fill in_ (team: Mohammad Altiwainy, Tahmid Ambia, Tajwar Khan, Arian Azad, Sammy Moussa)

This is a draft written from the sprint's GitHub record. The team reviews it at the retrospective meeting and changes anything it doesn't agree with before it counts as the team's minutes.

## 2. What Went Well

- **The platform ran a real event.** BuilderWars took place November 14–15 on the registration site, the organizer dashboard, check-in and the Discord bot. Everything we built in Sprints 1 and 2 was used by real participants, not just demoed.
- **Every member wrote unit tests.** All five members wrote `node:test` or Vitest unit tests for Assignment 5 (#97, #98/#109, #99, #106, #107).
- **CI now runs everyone's tests.** The `CI / test` check runs the API tests and the Discord bot's unit tests on every pull request (#105). A PR can't look green while someone's tests fail.
- **Code review produced real fixes.** Tahmid's review of FR-18 (#103) found eight defects, three of them major, including one that would have closed registration by accident and one that would have locked out people already on the waitlist. All eight were fixed with tests the same day, before merging. Arian's review of Sammy's tests (#106) also led to changes before the merge.
- **FR-16 shipped.** Organizers can export participant and attendance data (#90, closing #17).

## 3. What Didn't Go Well

- **Almost all the work landed in the last two days.** The burndown stayed flat from November 18 until December 13, then dropped steeply (see [burndown.md](burndown.md)). Part of that was the week spent wrapping up the event, but most was work that wasn't started, or wasn't merged, until the end.
- **Pull requests sat open for weeks.** FR-16 (#90) was open from November 14 to December 13. The unit-test PRs from December 1–2 waited eleven days. Finished work didn't count toward the sprint until someone reviewed it.
- **We still merged without a recorded review.** Sprint 1's retrospective said to stop merging PRs without review feedback. In Sprint 3, #90 and #99 were merged without a teammate's written review, and #98 was merged by mistake and had to be reverted (#108) and re-opened (#109).
- **The sprint started without most of its issues.** Testing, documentation and wrap-up work had no issues until December 13 (#100–#102), so the board didn't show what the team was doing.
- **Daily tracking slipped.** Sprint 1 committed us to daily stand-ups and daily updates of remaining hours. Sprint 3 has one scrum entry, and the Sprint 2 retrospective was never written up.
- **Not every committed feature is done.** FR-15 (post-event feedback) has no code yet, and FR-17 (#110) and FR-18 (#103, plus the Discord part) are still in review or in progress near the deadline.

## 4. Start / Stop / Continue

### Start

- Opening a pull request as soon as a piece works, and reviewing each PR within two days of it opening.
- Creating issues for all planned work at sprint planning, including tests, documentation and wrap-up tasks.
- Requiring one approving review and a passing `CI / test` check before anything merges into `main` (branch protection), so a review can't be skipped by accident.

### Stop

- Merging PRs, our own or others', without a written review.
- Letting finished work wait in an open PR while the burndown stays flat.
- Committing a full sprint load for the week right after an event.

### Continue

- Writing unit tests with each feature, and keeping every member's tests in CI.
- Reviews that point at specific lines and inputs, with the author pushing a fix and replying to each comment.
- Linking requirements, issues and PRs so delivered work can be traced.
- Keeping participant data out of copies and exports unless it's needed (FR-18 copies an event's content and schedule, never its registrations).

## 5. Two Actions

Sprint 3 is the last sprint, so these actions are about finishing cleanly and leaving the project ready for the next BuilderWars. Owners are proposed and need team agreement.

| Action | Proposed owner | When | Completion evidence |
|---|---|---|---|
| Turn on branch protection for `main`: one approving review and a passing `CI / test` check required to merge. | Mohammad Altiwainy | Before the final presentation | The repository settings show the rule, and the next PR can't merge until it's approved and green. |
| Move unfinished work to the product backlog with a short hand-off note: what's done, what's left, and where the code is. This covers FR-15, the rest of FR-17 and FR-18 (including the Discord role and channel per event), and the post-event wrap-up. | Each issue's owner (Tajwar FR-15, Arian FR-17, Mohammad and Tahmid FR-18, Mohammad and Tajwar #102) | By the end of the sprint, December 14 | Every open Sprint 3 issue has a comment with its status and remaining work, and is moved to the product backlog with its remaining estimate. |
