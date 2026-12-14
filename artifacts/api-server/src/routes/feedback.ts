import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  ACTIVE_STATUSES,
  db,
  EVENT_ID,
  feedbackPeriodsTable as periods,
  feedbackResponsesTable as responses,
  registrationsTable as registrations,
  usersTable,
} from "@workspace/db";
import {
  DATA_USE_NOTICE,
  RATING_QUESTIONS,
  validateFeedback,
} from "../lib/feedback";

// FR-15: attendees send one response; organizers open, close and reopen.
export const participantFeedback: IRouter = Router();
// admin.ts mounts this behind the /admin organizer guard.
export const organizerFeedback: IRouter = Router();

async function isOpen() {
  const [period] = await db
    .select()
    .from(periods)
    .where(eq(periods.eventId, EVENT_ID));
  return period?.isOpen ?? false;
}

const registeredAs = (email: string) =>
  and(
    eq(registrations.eventId, EVENT_ID),
    eq(registrations.email, email.trim().toLowerCase()),
  );

// Eligible: signed in with the email of an active, checked-in registration.
participantFeedback.all("/feedback", async (req, res, next) => {
  if (!req.user) {
    res.status(401).json({ error: "Sign in to give feedback." });
    return;
  }
  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, req.user.id));
  const [registration] = await db
    .select({ id: registrations.id })
    .from(registrations)
    .where(
      and(
        registeredAs(user?.email ?? ""),
        isNotNull(registrations.checkedInAt),
        inArray(registrations.status, ACTIVE_STATUSES),
      ),
    );
  if (!registration) {
    const error =
      "Feedback is for checked-in attendees. Sign in with the email you registered with.";
    res.status(403).json({ error });
    return;
  }
  res.locals.registrationId = registration.id;
  next();
});

participantFeedback.get("/feedback", async (_req, res) => {
  const [mine] = await db
    .select({ reopened: responses.reopened })
    .from(responses)
    .where(eq(responses.registrationId, res.locals.registrationId));
  const state = !(await isOpen())
    ? "closed"
    : mine && !mine.reopened
      ? "submitted"
      : "open";
  res.set("Cache-Control", "no-store");
  res.json({ state, questions: RATING_QUESTIONS, notice: DATA_USE_NOTICE });
});

participantFeedback.post("/feedback", async (req, res) => {
  if (!(await isOpen())) {
    res.status(409).json({ error: "Feedback is closed." });
    return;
  }
  const result = validateFeedback(req.body);
  if (!result.ok) {
    const { ok: _ok, ...problem } = result;
    res.status(400).json(problem);
    return;
  }
  const values = {
    ...result.value,
    eventId: EVENT_ID,
    registrationId: res.locals.registrationId as number,
    reopened: false,
    submittedAt: new Date(),
  };
  // One statement, so two quick submissions can't both get in.
  const [saved] = await db
    .insert(responses)
    .values(values)
    .onConflictDoUpdate({
      target: responses.registrationId,
      set: values,
      setWhere: eq(responses.reopened, true),
    })
    .returning({ id: responses.id });
  if (!saved) {
    res.status(409).json({ error: "You've already sent your feedback." });
    return;
  }
  res.status(201).json({ message: "Thanks, your feedback was saved." });
});

organizerFeedback.get("/admin/feedback/period", async (_req, res) => {
  res.json({ open: await isOpen() });
});

organizerFeedback.put("/admin/feedback/period", async (req, res) => {
  const open = req.body?.open;
  if (typeof open !== "boolean") {
    res.status(400).json({ error: "Send open as true or false." });
    return;
  }
  await db
    .insert(periods)
    .values({ eventId: EVENT_ID, isOpen: open })
    .onConflictDoUpdate({ target: periods.eventId, set: { isOpen: open } });
  res.json({ open });
});

organizerFeedback.post("/admin/feedback/reopen", async (req, res) => {
  // A closed period accepts nothing, so a reopen then would not help anyone.
  if (!(await isOpen())) {
    res
      .status(409)
      .json({ error: "Open feedback before reopening a response." });
    return;
  }
  const email = typeof req.body?.email === "string" ? req.body.email : "";
  const person = db
    .select({ id: registrations.id })
    .from(registrations)
    .where(registeredAs(email));
  const [reopened] = await db
    .update(responses)
    .set({ reopened: true })
    .where(inArray(responses.registrationId, person))
    .returning({ id: responses.id });
  if (!reopened) {
    res.status(404).json({ error: "No feedback response for that email." });
    return;
  }
  res.json({ reopened: true });
});
