# FR-17 Event and sponsor summary

Organizers can open **Event and Sponsor Summary** from the admin dashboard. The report contains event-scoped registration, approval, active-access, Discord verification, current attendance, feedback-response and approved-rating totals. It also shows the average approved rating on a 1–5 scale, rounded to two decimal places.

## Feedback source and approval

The project previously had no feedback source. This feature provides a persistent organizer-managed anonymous dataset. Open **Manage anonymous feedback dataset**, enter one whole-number rating (1–5) per line, or `-` for a response without a rating. Each line counts as one feedback response. Import only the current event's responses. Each import replaces the entire dataset; it never appends duplicate imports.

Check **I have reviewed these ratings and approve them for aggregate sponsor reporting** only after organizer review. Without that approval, ratings count toward total feedback responses but do not contribute to the approved rating count or average. The source records who last replaced it and when; these details are not exposed by the summary or exports. The API also supports per-response approval booleans for mixed reviewed/unreviewed data.

The feedback form requires explicit replacement confirmation. A version check rejects stale imports, and a transaction prevents partial replacement. Reload before retrying a failed or conflicting save.

No feedback dataset means **Unavailable**. Explicitly importing an empty dataset means **0 responses**. An available dataset with no approved numeric ratings has **0 approved rated responses** and an **Unavailable** average. Written feedback is neither accepted nor stored by this source; all written comments are omitted from sponsor output.

## Access and output

All endpoints run after the existing organizer guard:

- `GET /api/admin/summary` — printable HTML, download/print controls and organizer feedback management.
- `GET /api/admin/summary?format=json` — structured aggregate values, `null` for unavailable metrics.
- `GET /api/admin/summary?format=csv` — CSV attachment with aggregate values only.
- `GET /api/admin/summary/assets.js` — browser controls.
- `PUT /api/admin/summary/feedback` — atomically replaces up to 1,000 anonymous responses. JSON example:

```json
{
  "expectedVersion": null,
  "responses": [
    { "rating": 5, "approvedForReporting": true },
    { "rating": 4, "approvedForReporting": true },
    { "rating": null, "approvedForReporting": false }
  ]
}
```

Use `null` expectedVersion for the first import; thereafter use the feedbackVersion from the current JSON summary. Unknown input fields, including names, emails and written comments, are rejected. Ratings default to unapproved. Cross-site browser imports are rejected.

The report selects only aggregate fields. Names, email addresses, registration IDs, Discord identifiers and raw feedback do not enter exported data. CSV uses quoting and formula protection, and HTML escapes dynamic labels. Printing hides all organizer management controls and navigation. The browser print dialog can save a PDF.

The report uses a repeatable-read database snapshot. Optional Discord and feedback queries use savepoints so an unavailable integration cannot abort all other totals. If the registration source fails, the endpoint returns 503 instead of fabricated totals. Discord counts distinct registrations through EXISTS, not joined link rows. Attendance uses current checked_in_at, so FR-11 reversals reduce the count. Approved registrations are separate from active access (pending plus approved).

The report currently uses the application's EVENT_ID, consistently with the existing admin routes. It does not add cross-event selection or public sponsor access; an organizer downloads or prints the aggregate report to share.

## Setup without Docker

Use Node.js 24 and pnpm 10.34.6, with the project's existing local PostgreSQL and organizer login configuration. From Git Bash at the repository root:

```bash
pnpm install --frozen-lockfile
PORT=8080 BASE_PATH=/ pnpm run build
```

Set DATABASE_URL, ADMIN_EMAILS, GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET using the existing local configuration. The Google callback must match the local server origin. Do not commit these credentials. Start the server with migration 0010 enabled:

```bash
PORT=8080 RUN_MIGRATIONS=true pnpm --filter @workspace/api-server start
```

Visit `http://localhost:8080/admin` and sign in with an allowlisted organizer account. The build serves both the website and API from port 8080. Migration 0010 creates the two feedback tables; it does not replace or modify participant data.

## Verification

Formatter/input tests:

```bash
node --test artifacts/api-server/test/eventSummary.test.mjs
```

Full API suite against disposable PostgreSQL:

```bash
TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/postgres pnpm --filter @workspace/api-server test
```

The FR-17 integration suite creates and drops its own database, so the test PostgreSQL role must have CREATEDB permission. It checks organizer access, event isolation, corrected attendance, duplicate Discord links, feedback approval and averages, privacy, stale/concurrent writes, rollback, unavailable integrations, core-source failures and database rating constraints. Never point TEST_DATABASE_URL at production.

## Demo

1. Open the organizer summary and explain the event totals and generated time.
2. With no feedback imported, show **Unavailable** rather than zero.
3. Open feedback management and enter `5`, `4`, and `-` on separate lines. Approve ratings, confirm replacement and save. Expect 3 responses, 2 approved rated responses, and a 4.5 average.
4. Download the CSV. Show the aggregate rows and absence of participant details.
5. Click **Print summary**. Show the printable output without the management form.
6. To demonstrate the distinction, replace with an empty dataset: responses become 0 and the average remains unavailable.

Demo imports replace the event's feedback dataset. Use a local demonstration database, not the live event data.

## Implementation verification

The implementation was checked with the full TypeScript/build pipeline and 192 passing API tests, including 20 FR-17 tests, using a temporary local PostgreSQL instance. A local Chromium browser check exercised the organizer feedback form, approval-only average, CSV download, print button, print-specific hiding, and a 390-pixel mobile viewport without horizontal overflow or JavaScript errors. The resulting A4 print export contained the summary on one page. No live event database was used.

## Compatibility with FR-18

After FR-18 merged its event configuration as migration 0009, feedback storage was moved to migration 0010 and its schema snapshot regenerated from main's 0009 snapshot. Both organizer routers and both schema exports are retained. The combined implementation passed the full build and 231 API tests. A separate migration upgrade check preserved an existing FR-18 event, added the feedback tables, and verified a second migration run was safe.
