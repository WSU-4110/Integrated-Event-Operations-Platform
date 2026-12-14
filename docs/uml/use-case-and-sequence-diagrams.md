# Use case and sequence diagrams

These complement the class diagrams in [sprint-2-class-diagram.md](sprint-2-class-diagram.md) and [sprint-3-class-diagram.md](sprint-3-class-diagram.md), and the chatbot activity diagram in [../chatbot-activity-diagram.md](../chatbot-activity-diagram.md). Each use case names the requirement it satisfies; the requirements are GitHub issues listed in [../agile/product-backlog.md](../agile/product-backlog.md).

## Use case diagram

Mermaid has no use case diagram type, so actors are drawn as rounded boxes on the edges and use cases as ovals inside the system boundary.

```mermaid
flowchart LR
    participant(["👤 Participant"])
    organizer(["👤 Organizer"])
    google(["🔑 Google sign-in"])
    discord(["🤖 Discord bot"])
    sponsor(["👤 Sponsor"])

    subgraph site["BuilderWars platform (website + API)"]
        direction TB
        uc1(["Submit registration<br/>FR-01, FR-02"])
        uc14(["View the event hub, schedule<br/>and resources<br/>FR-12, FR-13, FR-14"])
        uc20(["Ask the FAQ chatbot<br/>FR-20"])
        uc15(["Submit post-event feedback<br/>FR-15"])
        uc19(["Sign in as an organizer<br/>FR-19"])
        uc3(["Search and update registrations<br/>FR-03, FR-04"])
        uc5(["Send approval notice and<br/>verification code<br/>FR-05"])
        uc10(["Check in and correct attendance<br/>FR-10, FR-11"])
        uc13(["Manage schedule, announcements<br/>and resources<br/>FR-12, FR-13"])
        uc16(["Export participant and<br/>attendance data<br/>FR-16"])
        uc17(["Generate feedback and<br/>sponsor summary<br/>FR-17"])
        uc18(["Configure and copy an event<br/>FR-18"])
    end

    subgraph bot["Discord server"]
        direction TB
        uc6(["Verify and link Discord account<br/>FR-06, FR-08"])
        uc7(["Assign Participant role<br/>and channels<br/>FR-07"])
        uc9(["Revoke Discord access<br/>FR-09"])
    end

    participant --- uc1
    participant --- uc14
    participant --- uc20
    participant --- uc15
    participant --- uc6

    organizer --- uc19
    organizer --- uc3
    organizer --- uc5
    organizer --- uc10
    organizer --- uc13
    organizer --- uc16
    organizer --- uc17
    organizer --- uc18

    uc19 --- google
    uc15 -. "include: sign in" .-> google
    uc3 -. "include" .-> uc19
    uc6 -. "include" .-> uc7
    uc6 --- discord
    uc7 --- discord
    uc9 --- discord
    uc17 --- sponsor
```

Notes:

- Every organizer use case includes **Sign in as an organizer** (FR-19). The `/admin` guard in `artifacts/api-server/src/routes/admin.ts` enforces it, and the 401/403 tests in `test/security.test.mjs` check every organizer route.
- **Submit post-event feedback** (FR-15) is in PR #117. FR-17's sponsor summary currently counts an organizer-imported anonymous dataset, not FR-15 responses.
- **Revoke Discord access** (FR-09) runs from the bot's sync job, which deactivates a Discord link when its website registration stops being active (`SyncResult.deactivated` in `src/services/verificationService.ts` on the `Discord-Bot` branch).

## Sequence diagram: from registration to Discord access

The main end-to-end use case (FR-01 → FR-04 → FR-05 → FR-06 → FR-07), including the alternative paths shown in the demo.

```mermaid
sequenceDiagram
    autonumber
    actor P as Participant
    participant Web as Website (React)
    participant API as API server (Express)
    participant DB as PostgreSQL
    participant Mail as Email (Resend)
    actor O as Organizer
    participant Bot as Discord bot

    P->>Web: Fill in the registration form
    Web->>API: POST /api/registrations
    API->>API: Validate input (.edu email, required fields)
    alt Invalid input
        API-->>Web: 400 "A .edu email address is required."
        Web-->>P: Show what to fix
    else Registration closed (FR-18)
        API-->>Web: 403 "Registration for this event is closed."
    else Valid
        API->>DB: Insert registration (status = event's initial status)
        API->>Mail: Confirmation email
        API-->>Web: 201 Created
    end

    O->>Web: Open the dashboard (signed in with Google)
    Web->>API: PATCH /api/admin/registrations/:id/status (approved)
    API->>DB: Update status and record history
    O->>Web: Send verification code
    Web->>API: POST /api/admin/registrations/:id/verification-code
    API->>DB: Lock row, check status is active, store code (24 h)
    API->>Mail: Approval notice with verification code
    Mail-->>P: Email

    P->>Bot: /verify, then enter registration email
    Bot->>Bot: Rate-limit check
    Bot->>DB: Find active registration by email
    alt No match or not eligible
        Bot-->>P: Explain and point to an organizer
    else Already linked to another account
        Bot-->>P: Ask an organizer for help
    else Match
        Bot->>DB: Save Discord link
        Bot->>Bot: Give Participant role
        Bot-->>P: Verified, channels unlocked
    end
```

Where to find each step in the code:

| Step | Code |
| --- | --- |
| Registration and validation | `artifacts/api-server/src/routes/registration.ts` |
| Status change and history | `PATCH /admin/registrations/:id/status` in `artifacts/api-server/src/routes/admin.ts` |
| Verification code | `issueAndSendVerificationCode` in `artifacts/api-server/src/lib/verificationCode.ts` |
| `/verify` and role | `src/components/modals/verifyModal.ts` and `src/services/verificationService.ts` on the `Discord-Bot` branch |
