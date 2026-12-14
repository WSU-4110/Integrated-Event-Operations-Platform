# Sprint 3 Class Diagram

The main classes, modules and database tables added or changed in Sprint 3, grouped by who built them. Tables are shown as classes with their key columns, and TypeScript modules of plain functions are shown as `<<module>>` classes. Classes from Sprint 2 that the new work connects to are repeated with only the fields that matter here; the full Sprint 2 diagram is in [sprint-2-class-diagram.md](sprint-2-class-diagram.md).

Some of this work was still in review at the end of the sprint. The [status table](#status) says which.

```mermaid
classDiagram
    direction LR

    %% From Sprint 2, for context
    class Registration {
        +int id
        +string eventId
        +string email
        +string status
        +string source
    }
    class EventContent {
        +int id
        +string eventId
        +bool published
    }
    class EventScheduleItem {
        +int id
        +string eventId
        +Date startTime
        +Date endTime
        +bool published
    }
    class ParticipantLink {
        +string discordUserId
        +int registrationId
        +bool active
        +bool checkedIn
    }
    class Team {
        +string name
        +int memberCount
    }

    %% FR-18 event configuration (Mohammad)
    class HackathonEvent {
        +string id
        +string name
        +string location
        +Date startsAt
        +Date endsAt
        +bool registrationOpen
        +string initialStatus
        +string discordRoleId
        +string discordChannelId
    }
    class EventConfigRules {
        <<module>>
        +validateEventConfig(input) EventConfigResult
        +validateEventUpdate(current, input) EventConfigResult
        +shiftTime(time, from, to) Date
        +itemsOutsideEvent(items, from, event) string[]
    }
    class OrganizerEventsRouter {
        +listEvents()
        +createEvent(config)
        +updateEvent(id, changes)
        +copyEvent(id, config)
    }
    class RegistrationRouter {
        +submitRegistration(input)
    }
    class RegistrationEmail {
        <<module>>
        +buildRegistrationEmail(details) Email
        +sendRegistrationConfirmation(details)
    }
    OrganizerEventsRouter ..> EventConfigRules : validates with
    OrganizerEventsRouter ..> HackathonEvent : creates and updates
    OrganizerEventsRouter ..> EventContent : copies as drafts
    OrganizerEventsRouter ..> EventScheduleItem : copies, shifted
    RegistrationRouter ..> HackathonEvent : reads open and initial status
    RegistrationRouter ..> Registration : creates
    RegistrationRouter ..> RegistrationEmail : sends confirmation or waitlist email
    HackathonEvent "1" --> "*" Registration : eventId
    HackathonEvent "1" --> "*" EventContent : eventId
    HackathonEvent "1" --> "*" EventScheduleItem : eventId

    %% Shared organizer helpers, split out for unit testing (Mohammad)
    class AdminHelpers {
        <<module>>
        +parseId(value) int
        +normalizeDiscordUsername(value) string
        +isUniqueViolation(err) bool
        +discordStatus(id, links) string
        +csvCell(value) string
    }
    class AdminRouter {
        +listRegistrations(query)
        +exportCsv(filters, fields)
    }
    AdminRouter ..> AdminHelpers
    RegistrationRouter ..> AdminHelpers : isUniqueViolation
    OrganizerEventsRouter ..> AdminHelpers : isUniqueViolation

    %% FR-16 data export (Sammy)
    AdminRouter ..> Registration : exports filtered rows
    AdminRouter ..> Team : team status filter

    %% FR-17 event and sponsor summary (Arian)
    class EventFeedbackDataset {
        +string eventId
        +int version
        +string updatedBy
    }
    class EventFeedback {
        +int id
        +string eventId
        +int rating
        +bool approvedForReporting
    }
    class EventSummary {
        +SummaryMetric[] metrics
    }
    class EventSummaryRules {
        <<module>>
        +parseFeedbackImport(value) FeedbackImport
        +summaryCsv(summary) string
        +summaryHtml(summary) string
    }
    class OrganizerEventSummaryRouter {
        +getSummary()
        +replaceFeedback(import)
    }
    EventFeedbackDataset "1" --> "*" EventFeedback
    OrganizerEventSummaryRouter ..> EventFeedbackDataset : replaces, version checked
    OrganizerEventSummaryRouter ..> EventSummaryRules
    OrganizerEventSummaryRouter ..> EventSummary : builds
    EventSummary ..> Registration : counts
    EventSummary ..> EventFeedback : approved ratings only

    %% Discord bot /admin stats (Tahmid)
    class StatsService {
        <<interface>>
        +snapshot() Promise~EventStats~
    }
    class EventStats {
        +int registered
        +int waitlisted
        +int verified
        +int checkedIn
        +int checkInPercent
        +int teams
        +WorkshopFill[] workshops
    }
    class WorkshopFill {
        +string name
        +int registered
        +int capacity
        +int waitlisted
    }
    StatsService ..> EventStats : returns
    EventStats "1" --> "*" WorkshopFill
    StatsService ..> ParticipantLink : counts active
    StatsService ..> Team : counts
    StatsService ..> Registration : counts by status
```

## Design notes

- **Re-validating partial updates:** `validateEventUpdate` merges the changed fields into the saved event and runs the same rules as `validateEventConfig`, so an edit can't leave an event invalid (FR-18, PR #103).
- **Copy, never share:** copying an event creates new `EventContent` and `EventScheduleItem` rows for the new event ID, unpublished and shifted in time. Registrations and attendance are never copied (FR-18, NFR-02).
- **Dependency injection for testing:** `createStatsService(repos)` takes its repositories as an argument, the same as the bot's other services, so tests pass an in-memory database (PR #112).
- **Helpers moved out of routes:** `AdminHelpers` holds the pure functions that used to sit inside `admin.ts`, so they can be unit tested without a server or database (Assignment 5, PR #109).

## Status

| Area | Owner | Classes | Status |
| --- | --- | --- | --- |
| Event configuration (FR-18) | Mohammad Altiwainy | HackathonEvent, EventConfigRules, OrganizerEventsRouter, RegistrationRouter, RegistrationEmail | In review, [PR #103](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/103) |
| Shared organizer helpers | Mohammad Altiwainy | AdminHelpers | Merged, [PR #109](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/109) |
| Data export (FR-16) | Sammy Moussa | AdminRouter (export) | Merged, [PR #90](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/90) |
| Event and sponsor summary (FR-17) | Arian Azad | EventFeedbackDataset, EventFeedback, EventSummary, EventSummaryRules, OrganizerEventSummaryRouter | In review, [PR #110](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/110) |
| Discord `/admin stats` | Tahmid Ambia | StatsService, EventStats, WorkshopFill | In review, [PR #112](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/112) |
| Post-event feedback (FR-15) | Tajwar Khan | None yet | Not started; Tajwar's Sprint 3 work was unit tests for the chatbot classes from Sprint 2 ([PR #99](https://github.com/WSU-4110/Integrated-Event-Operations-Platform/pull/99)) |
