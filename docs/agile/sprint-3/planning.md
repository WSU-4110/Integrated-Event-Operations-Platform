# Sprint 3 planning

- **Milestone:** Sprint-3, due December 14, 2026
- **Planning date:** December 13, 2026
- **Attendees:** _to fill in_

## Sprint goal

Finish the post-event features (feedback, data export, summary reporting, and configuring a future event), add unit tests, and close out BuilderWars 2026.

## Why the sprint started late

BuilderWars ran November 14–15, right at the end of Sprint 2 (due November 17). The team spent that week running the event and merging the Sprint 2 work it depended on. Sprint 3 work started late and is concentrated near the end of the sprint, which the burndown shows.

## Committed issues

| Issue | Title | Owner |
| --- | --- | --- |
| [#16](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/16) | [FR-15] Submit Post-Event Feedback | Tajwar |
| [#17](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/17) | [FR-16] Export Participant and Attendance Data | Sammy |
| [#18](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/18) | [FR-17] Generate Feedback and Sponsor Summary | Arian |
| [#19](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/19) | [FR-18] Configure a Future Hackathon Event | Mohammad (event configuration), Tahmid (Discord role and channel per event) |
| [#100](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/100) | [TASK] Unit tests for Assignment 5 | Everyone |
| [#101](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/101) | [TASK] Sprint 3 Scrum records and UML update | Mohammad |
| [#102](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/issues/102) | [TASK] Post-event wrap-up for BuilderWars 2026 | Mohammad, Tajwar |

## Decisions

- **2026-12-13 (Mohammad):** FR-18 is split. Mohammad builds the event configuration API (create, copy, open or close registration). Tahmid makes the Discord bot use each event's role and channel.
- **2026-12-13 (Mohammad):** Copying an event copies its announcements, resources and schedule as unpublished drafts, and never copies registrations or attendance.
