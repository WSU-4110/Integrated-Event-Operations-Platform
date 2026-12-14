import { asc, eq } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  db,
  eventContentTable,
  eventScheduleTable,
  eventsTable,
} from "@workspace/db";
import { isUniqueViolation } from "../lib/adminHelpers";
import {
  itemsOutsideEvent,
  shiftTime,
  validateEventConfig,
  validateEventUpdate,
} from "../lib/eventConfig";

// FR-18: organizers configure an event, or copy one for a future hackathon.
// admin.ts mounts this behind the /admin organizer guard. The check below is
// a second line of defense: if the router is ever mounted somewhere else,
// these routes still refuse signed-out requests instead of running.
export const organizerEvents: IRouter = Router();

organizerEvents.use("/admin/events", (req, res, next) => {
  if (!req.user) {
    res.status(401).json({ error: "Sign in to manage events." });
    return;
  }
  next();
});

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

// Changes any of an event's settings except its ID: name, location, dates,
// registration, initial status and Discord IDs. Only the fields sent change.
organizerEvents.patch("/admin/events/:id", async (req, res): Promise<void> => {
  const [current] = await db
    .select()
    .from(eventsTable)
    .where(eq(eventsTable.id, req.params.id));
  if (!current) {
    res.status(404).json({ error: "Event not found." });
    return;
  }
  const result = validateEventUpdate(current, req.body);
  if (!result.ok) {
    res.status(400).json({ error: result.errors.join(" "), errors: result.errors });
    return;
  }
  const { id: _id, ...changes } = result.value;
  const [event] = await db
    .update(eventsTable)
    .set({ ...changes, updatedAt: new Date() })
    .where(eq(eventsTable.id, current.id))
    .returning();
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

    // Sessions keep their offset from the start of the event. If the new
    // event is shorter, some would land after it ends, so refuse the copy and
    // say which ones instead of saving a schedule that doesn't fit.
    const sourceSchedule = await db
      .select({
        title: eventScheduleTable.title,
        startTime: eventScheduleTable.startTime,
        endTime: eventScheduleTable.endTime,
      })
      .from(eventScheduleTable)
      .where(eq(eventScheduleTable.eventId, source.id));
    const outside = itemsOutsideEvent(sourceSchedule, source.startsAt, next);
    if (outside.length > 0) {
      res.status(400).json({
        error: `These schedule items would fall outside the new event's dates: ${outside.join(", ")}. Make the new event at least as long as the old one, or move those items first.`,
        outsideEvent: outside,
      });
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
