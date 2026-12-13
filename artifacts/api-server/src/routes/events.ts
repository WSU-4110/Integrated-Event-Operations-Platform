import { asc, eq } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  db,
  eventContentTable,
  eventScheduleTable,
  eventsTable,
} from "@workspace/db";
import { shiftTime, validateEventConfig } from "../lib/eventConfig";

// FR-18: organizers configure an event, or copy one for a future hackathon.
// Mounted behind the /admin auth guard in admin.ts.
export const organizerEvents: IRouter = Router();

function isUniqueViolation(err: unknown): boolean {
  const code =
    (err as { code?: string })?.code ??
    (err as { cause?: { code?: string } })?.cause?.code;
  return code === "23505";
}

const DUPLICATE_ID = "An event with this ID already exists.";

organizerEvents.get("/admin/events", async (_req, res) => {
  const events = await db
    .select()
    .from(eventsTable)
    .orderBy(asc(eventsTable.startsAt));
  res.set("Cache-Control", "no-store").json(events);
});

organizerEvents.post("/admin/events", async (req, res): Promise<void> => {
  const result = validateEventConfig(req.body);
  if (!result.ok) {
    res.status(400).json({ error: result.errors.join(" "), errors: result.errors });
    return;
  }
  try {
    const [event] = await db.insert(eventsTable).values(result.value).returning();
    res.status(201).json(event);
  } catch (err) {
    if (isUniqueViolation(err)) {
      res.status(409).json({ error: DUPLICATE_ID });
      return;
    }
    throw err;
  }
});

// Opens or closes registration for an event.
organizerEvents.patch("/admin/events/:id", async (req, res): Promise<void> => {
  const open = (req.body as { registrationOpen?: unknown })?.registrationOpen;
  if (typeof open !== "boolean") {
    res.status(400).json({ error: "Registration open must be true or false." });
    return;
  }
  const [event] = await db
    .update(eventsTable)
    .set({ registrationOpen: open, updatedAt: new Date() })
    .where(eq(eventsTable.id, req.params.id))
    .returning();
  if (!event) {
    res.status(404).json({ error: "Event not found." });
    return;
  }
  res.json(event);
});

// Creates a new event from an existing one's announcements, resources and
// schedule. Registrations, attendance and other participant data are never
// copied. Copied items start unpublished so organizers review them first.
organizerEvents.post(
  "/admin/events/:id/copy",
  async (req, res): Promise<void> => {
    const result = validateEventConfig(req.body);
    if (!result.ok) {
      res.status(400).json({ error: result.errors.join(" "), errors: result.errors });
      return;
    }
    const next = result.value;
    const [source] = await db
      .select()
      .from(eventsTable)
      .where(eq(eventsTable.id, req.params.id));
    if (!source) {
      res.status(404).json({ error: "Event not found." });
      return;
    }

    try {
      const copied = await db.transaction(async (tx) => {
        const [event] = await tx.insert(eventsTable).values(next).returning();

        const content = await tx
          .select()
          .from(eventContentTable)
          .where(eq(eventContentTable.eventId, source.id));
        if (content.length > 0) {
          await tx.insert(eventContentTable).values(
            content.map(({ id: _id, updatedAt: _u, ...item }) => ({
              ...item,
              eventId: next.id,
              published: false,
              authorId: req.user!.id,
            })),
          );
        }

        const schedule = await tx
          .select()
          .from(eventScheduleTable)
          .where(eq(eventScheduleTable.eventId, source.id));
        if (schedule.length > 0) {
          await tx.insert(eventScheduleTable).values(
            schedule.map(({ id: _id, updatedAt: _u, ...item }) => ({
              ...item,
              eventId: next.id,
              published: false,
              startTime: shiftTime(item.startTime, source.startsAt, next.startsAt),
              endTime: shiftTime(item.endTime, source.startsAt, next.startsAt),
            })),
          );
        }

        return {
          event: event!,
          copied: { content: content.length, schedule: schedule.length },
        };
      });
      res.status(201).json(copied);
    } catch (err) {
      if (isUniqueViolation(err)) {
        res.status(409).json({ error: DUPLICATE_ID });
        return;
      }
      throw err;
    }
  },
);
