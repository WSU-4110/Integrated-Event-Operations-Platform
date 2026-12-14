# Sprint 3 burndown explanation

- **Sprint:** November 18 – December 14, 2026 (milestone [Sprint-3](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/milestone/3))
- **Written:** December 13, 2026, evening. The "Where it ends" section was updated on December 14.

## What the chart shows

The burndown has three parts:

1. **A flat line from November 18 to about December 12.** Almost no remaining work came off during the first three and a half weeks.
2. **A jump up on December 13.** Three task issues (#100–#102) were added to the sprint, so the remaining work rose before it fell.
3. **A steep drop on December 13–14.** Most of the sprint's merged work landed in the last two days.

It is not the steady diagonal of an ideal burndown. The sections below explain each part and what we are changing because of it.

## Why the line was flat

**The event took the first week.** BuilderWars ran November 14–15, at the very end of Sprint 2 (due November 17). The week after went to wrapping up the event and merging the last Sprint 2 work (the Sprint 2 UML diagram and a test fix, #94 and #95, on November 17). No Sprint 3 feature work started that week.

**Work happened, but it wasn't counted until it merged.** We burn down an item only when its pull request is merged. Several pieces of work were written well before the drop but sat open:

| Work | Opened | Merged |
| --- | --- | --- |
| FR-16 participant and attendance export (#90) | Nov 14 | Dec 13 |
| Tahmid's unit tests (#97) | Dec 1 | Dec 13 |
| Mohammad's unit tests (#98) | Dec 2 | Dec 13 |
| Tajwar's unit tests (#99) | Dec 2 | Dec 13 |

So part of the flat line is a review backlog, not idle time: the code existed, but nobody reviewed and merged it until December 13.

**Post-event features waited on the event.** FR-15 (feedback), FR-17 (feedback and sponsor summary) and FR-18 (configure a future event) only make sense after the event, and their design depended on what we learned running it. That pushed their start late in the sprint.

## Why the line went up on December 13

At sprint planning on December 13 we noticed the milestone only held the four feature issues from the original backlog (#16–#19). Work the team was already doing had no issue, so it wasn't on the chart. We added:

- [#100](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/100) Unit tests for Assignment 5 (everyone)
- [#101](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/101) Sprint 3 Scrum records and UML update (Mohammad)
- [#102](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/102) Post-event wrap-up for BuilderWars 2026 (Mohammad, Tajwar)

This is a scope correction, not new features: it makes the chart show the work we were actually doing.

## Why it dropped so steeply

On December 13–14 the team:

- merged FR-16's export (#90, closing #17);
- merged every member's unit tests that were ready (#97, #98/#109, #99, #106), and added a CI step that runs all of them on every pull request (#105);
- opened FR-18's event configuration API (#103), which went through a full code review with eight comments, all fixed the same day;
- opened FR-17's summary (#110) and Tahmid's `/admin stats` command (#112);
- merged the Sprint 3 planning and scrum notes (#104).

## Where it ends

At 6 pm on December 14, 2026:

| Issue | Status |
| --- | --- |
| #16 FR-15 feedback | Done: API in PR #117, form and organizer controls in PR #119 (Tajwar) |
| #17 FR-16 export | Done: PR #90 (Sammy) |
| #18 FR-17 summary | Done: PR #110 (Arian) |
| #19 FR-18 configure a future event | Website part done in PR #103 (Mohammad). Tahmid's Discord part (a role and channel per event) was not started and moves to the product backlog with its 6-hour estimate |
| #100 unit tests | Done: PRs #97, #98/#109, #99, #106, #107 |
| #101 Scrum records and UML | Done: planning, scrum notes, this explanation, class diagram (PRs #104, #113, #116, #120), use case and sequence diagrams (PR #118). The review and retrospective are PRs #115 and #114 |
| #102 post-event wrap-up | Not done in code; moves to the product backlog |

Tahmid's `/admin stats` (PR #112) is merged into the `Discord-Bot` branch, which the bot deploys from, not into `main`.

## What we will do differently

- **Merge small and often.** Open a pull request as soon as a piece works and review it within two days, so the chart moves when the work is done, not when someone has time to review.
- **Put all work on the board at planning.** Tests, documentation and wrap-up tasks get issues on day one, so the chart doesn't jump up late in the sprint.
- **Plan around the event.** For a sprint that starts right after an event, plan a lighter first week instead of committing the full load from day one.
- **Update the burndown after every stand-up,** with remaining work only, as the workbook instructions say, so the flat stretch would have been visible (and discussed) while there was still time to act.
