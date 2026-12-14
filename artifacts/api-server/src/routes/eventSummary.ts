import { Router, type IRouter } from "express";
import { and, count, eq, exists, sql } from "drizzle-orm";
import {
  db,
  discordParticipantLinksTable,
  EVENT_ID,
  eventFeedbackDatasetsTable,
  eventFeedbackTable,
  registrationsTable,
} from "@workspace/db";
import {
  parseFeedbackImport,
  summaryCsv,
  summaryHtml,
  summaryScript,
  type EventSummary,
} from "../lib/eventSummary";

export const organizerEventSummary: IRouter = Router();
const datasets = eventFeedbackDatasetsTable;
const feedback = eventFeedbackTable;

organizerEventSummary.use("/admin/summary", (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  res.set("X-Content-Type-Options", "nosniff");
  next();
});

organizerEventSummary.get("/admin/summary/assets.js", (_req, res) => {
  res.type("application/javascript").send(summaryScript);
});

organizerEventSummary.put("/admin/summary/feedback", async (req, res) => {
  const origin = req.get("origin");
  try {
    if (
      req.get("sec-fetch-site") === "cross-site" ||
      (origin && new URL(origin).host !== req.get("host"))
    ) {
      res
        .status(403)
        .json({ error: "Use the organizer page to import feedback." });
      return;
    }
  } catch {
    res.status(403).json({ error: "Invalid request origin." });
    return;
  }
  if (!req.is("application/json")) {
    res.status(415).json({ error: "Send feedback as application/json." });
    return;
  }
  const input = parseFeedbackImport(req.body);
  if (!input) {
    res
      .status(400)
      .json({
        error:
          "Send a current expectedVersion and up to 1,000 anonymous responses with a rating of 1–5 or null and an optional approval boolean. No other fields are accepted.",
      });
    return;
  }
  try {
    const result = await db.transaction(async (tx) => {
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext(${`feedback:${EVENT_ID}`}))`,
      );
      const [current] = await tx
        .select()
        .from(datasets)
        .where(eq(datasets.eventId, EVENT_ID));
      if ((current?.version ?? null) !== input.expectedVersion) return null;
      const version = (current?.version ?? 0) + 1;
      await tx
        .insert(datasets)
        .values({ eventId: EVENT_ID, version, updatedBy: req.user!.id })
        .onConflictDoUpdate({
          target: datasets.eventId,
          set: { version, updatedBy: req.user!.id, updatedAt: new Date() },
        });
      await tx.delete(feedback).where(eq(feedback.eventId, EVENT_ID));
      if (input.responses.length) {
        await tx
          .insert(feedback)
          .values(
            input.responses.map((row) => ({ ...row, eventId: EVENT_ID })),
          );
      }
      return { version, responseCount: input.responses.length };
    });
    if (!result) {
      res
        .status(409)
        .json({
          error:
            "Feedback was changed by another organizer. Refresh the summary before importing again.",
        });
      return;
    }
    res.json(result);
  } catch {
    res
      .status(503)
      .json({
        error:
          "Feedback could not be saved. No partial replacement was committed. Refresh before retrying.",
      });
  }
});

organizerEventSummary.get("/admin/summary", async (req, res) => {
  const format = req.query.format ?? "html";
  if (
    !["html", "csv", "json"].includes(format as string) ||
    typeof format !== "string"
  ) {
    res.status(400).json({ error: "Use html, csv, or json format." });
    return;
  }
  try {
    const summary = await db.transaction(
      async (tx): Promise<EventSummary> => {
        const [totals] = await tx
          .select({
            registrations: count(),
            approved: sql<number>`count(*) filter (where ${registrationsTable.status} = 'approved')::integer`,
            active: sql<number>`count(*) filter (where ${registrationsTable.status} in ('pending', 'approved'))::integer`,
            attendance: sql<number>`count(*) filter (where ${registrationsTable.checkedInAt} is not null)::integer`,
          })
          .from(registrationsTable)
          .where(eq(registrationsTable.eventId, EVENT_ID));
        let discordVerified: number | null = null;
        try {
          discordVerified = await tx.transaction(async (optional) => {
            const [row] = await optional
              .select({ total: count() })
              .from(registrationsTable)
              .where(
                and(
                  eq(registrationsTable.eventId, EVENT_ID),
                  exists(
                    optional
                      .select({ one: discordParticipantLinksTable.id })
                      .from(discordParticipantLinksTable)
                      .where(
                        and(
                          eq(
                            discordParticipantLinksTable.registrationId,
                            registrationsTable.id,
                          ),
                          eq(discordParticipantLinksTable.active, true),
                        ),
                      ),
                  ),
                ),
              );
            return Number(row.total);
          });
        } catch {
          discordVerified = null;
        }
        let feedbackVersion: number | null = null;
        let responses: number | null = null;
        let approvedRatings: number | null = null;
        let average: number | null = null;
        try {
          const result = await tx.transaction(async (optional) => {
            const [dataset] = await optional
              .select({ version: datasets.version })
              .from(datasets)
              .where(eq(datasets.eventId, EVENT_ID));
            if (!dataset) return null;
            const [ratings] = await optional
              .select({
                responses: count(),
                approved: sql<number>`count(*) filter (where ${feedback.approvedForReporting} and ${feedback.rating} is not null)::integer`,
                average: sql<
                  string | null
                >`round(avg(${feedback.rating}) filter (where ${feedback.approvedForReporting}), 2)`,
              })
              .from(feedback)
              .where(eq(feedback.eventId, EVENT_ID));
            return { version: dataset.version, ...ratings };
          });
          if (result) {
            feedbackVersion = result.version;
            responses = Number(result.responses);
            approvedRatings = Number(result.approved);
            average = result.average === null ? null : Number(result.average);
          }
        } catch {
          feedbackVersion = null;
        }
        return {
          eventId: EVENT_ID,
          generatedAt: new Date().toISOString(),
          feedbackVersion,
          metrics: [
            { label: "Registrations", value: Number(totals.registrations) },
            { label: "Approved registrations", value: Number(totals.approved) },
            { label: "Active access", value: Number(totals.active) },
            { label: "Discord verified", value: discordVerified },
            { label: "Attendance", value: Number(totals.attendance) },
            { label: "Feedback responses", value: responses },
            { label: "Approved rated responses", value: approvedRatings },
            { label: "Average approved rating (1–5)", value: average },
          ],
        };
      },
      { isolationLevel: "repeatable read", accessMode: "read only" },
    );
    if (format === "json") {
      res.json(summary);
    } else if (format === "csv") {
      res.set(
        "Content-Disposition",
        'attachment; filename="event-sponsor-summary.csv"',
      );
      res.type("text/csv").send(summaryCsv(summary));
    } else {
      res.set(
        "Content-Security-Policy",
        "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
      );
      res.type("html").send(summaryHtml(summary));
    }
  } catch {
    res
      .status(503)
      .json({
        error: "The event summary is unavailable. Please try again later.",
      });
  }
});
