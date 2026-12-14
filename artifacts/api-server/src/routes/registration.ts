import { Router, type IRouter } from "express";
import { and, eq, isNull, not } from "drizzle-orm";
import { db, EVENT_ID, eventsTable, registrationsTable } from "@workspace/db";
import {
  SubmitRegistrationBody,
  CheckRegistrationQueryParams,
} from "@workspace/api-zod";
import { isUniqueViolation } from "../lib/adminHelpers";
import {
  informationPacketPath,
  sendRegistrationConfirmation,
} from "../lib/registrationConfirmationEmail";

const router: IRouter = Router();

const DUPLICATE_MESSAGE =
  "This email is already registered for BuilderWars. Check your inbox for the confirmation, or contact awssbg@wayne.edu.";

function normalizeEmail(email: string): string {
  return email.toLowerCase().trim();
}

// People imported from the old waitlist have no Discord username yet. When
// they submit the form, their existing row is completed instead of being
// refused as a duplicate; their original sign-up date is kept.
const incompleteWaitlistEntry = and(
  eq(registrationsTable.source, "waitlist"),
  isNull(registrationsTable.discordUsername),
);

router.post("/registrations", async (req, res): Promise<void> => {
  const parsed = SubmitRegistrationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Some fields are missing or invalid. Please check the form.",
    });
    return;
  }

  const input = parsed.data;

  // Only currently enrolled students with .edu addresses can register.
  if (!/^[^\s@]+@[^\s@]+\.edu$/i.test(input.email)) {
    res.status(400).json({ error: "A .edu email address is required." });
    return;
  }

  // FR-18: an organizer can close registration. With no saved configuration
  // for this event, registration stays open as before.
  const [event] = await db
    .select({
      registrationOpen: eventsTable.registrationOpen,
      initialStatus: eventsTable.initialStatus,
    })
    .from(eventsTable)
    .where(eq(eventsTable.id, EVENT_ID));
  const closed = Boolean(event && !event.registrationOpen);

  const email = normalizeEmail(input.email);
  const teamName =
    input.team_status === "has_team" ? input.team_name?.trim() || null : null;

  const details = {
    name: input.name.trim(),
    school: input.school.trim(),
    classStanding: input.class_standing,
    experienceLevel: input.experience_level,
    discordUsername: input.discord_username.trim(),
    teamStatus: input.team_status,
    teamName,
  };

  const completeWaitlistEntry = () =>
    db
      .update(registrationsTable)
      .set(details)
      .where(
        and(
          eq(registrationsTable.eventId, EVENT_ID),
          eq(registrationsTable.email, email),
          incompleteWaitlistEntry,
        ),
      )
      .returning();

  let registration;
  if (closed) {
    // Closing registration stops new sign-ups only. People already on the
    // waitlist can still finish their entry.
    [registration] = await completeWaitlistEntry();
    if (!registration) {
      res.status(403).json({ error: "Registration for this event is closed." });
      return;
    }
  } else {
    try {
      [registration] = await db
        .insert(registrationsTable)
        .values({
          ...details,
          email,
          ...(event ? { status: event.initialStatus } : {}),
        })
        .returning();
    } catch (err: unknown) {
      if (isUniqueViolation(err)) {
        const [completed] = await completeWaitlistEntry();
        if (!completed) {
          res.status(409).json({ error: DUPLICATE_MESSAGE });
          return;
        }
        registration = completed;
      } else {
        req.log.error({ err }, "Failed to save registration");
        res
          .status(500)
          .json({
            error: "We couldn't save your registration. Please try again.",
          });
        return;
      }
    }
  }
  if (!registration) {
    res
      .status(500)
      .json({ error: "We couldn't save your registration. Please try again." });
    return;
  }

  // The registration is saved at this point. A failed email doesn't undo it;
  // confirmation_email_sent_at stays empty so organizers can see who needs a
  // resend (NFR-04).
  let emailSent = false;
  try {
    await sendRegistrationConfirmation({
      name: registration.name,
      email: registration.email,
      discordUsername: registration.discordUsername,
      waitlisted: registration.status === "waitlisted",
    });
    await db
      .update(registrationsTable)
      .set({ confirmationEmailSentAt: new Date() })
      .where(eq(registrationsTable.id, registration.id));
    emailSent = true;
  } catch (err: unknown) {
    req.log.error(
      { err, registrationId: registration.id },
      "Registration saved but the confirmation email was not sent",
    );
  }

  res.status(201).json({
    id: registration.id,
    name: registration.name,
    email: registration.email,
    status: registration.status,
    confirmation_email_sent: emailSent,
  });
});

router.get("/registrations/check", async (req, res): Promise<void> => {
  const parsed = CheckRegistrationQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid query parameters" });
    return;
  }

  const existing = await db
    .select({ id: registrationsTable.id })
    .from(registrationsTable)
    .where(
      and(
        eq(registrationsTable.eventId, EVENT_ID),
        eq(registrationsTable.email, normalizeEmail(parsed.data.email)),
        // An incomplete waitlist entry can still submit the form.
        not(incompleteWaitlistEntry!),
      ),
    );

  res.json({ registered: existing.length > 0 });
});

router.get("/information-packet", (_req, res): void => {
  res.download(
    informationPacketPath,
    "BuilderWars-Information-Packet.pdf",
    (err) => {
      if (err && !res.headersSent) {
        res
          .status(500)
          .json({ error: "The information packet is unavailable." });
      }
    },
  );
});

export default router;
