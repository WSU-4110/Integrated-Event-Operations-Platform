import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { registrationsTable } from "./registrations";

// FR-15: whether organizers are accepting feedback. No row means closed.
export const feedbackPeriodsTable = pgTable("feedback_periods", {
  eventId: text("event_id").primaryKey(),
  isOpen: boolean("is_open").notNull(),
});

// One response per registration. An organizer can reopen it for one resend.
export const feedbackResponsesTable = pgTable("feedback_responses", {
  id: serial("id").primaryKey(),
  eventId: text("event_id").notNull(),
  registrationId: integer("registration_id")
    .notNull()
    .unique()
    .references(() => registrationsTable.id, { onDelete: "cascade" }),
  ratings: jsonb("ratings").$type<Record<string, number>>().notNull(),
  wentWell: text("went_well"),
  improve: text("improve"),
  reopened: boolean("reopened").notNull().default(false),
  submittedAt: timestamp("submitted_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
