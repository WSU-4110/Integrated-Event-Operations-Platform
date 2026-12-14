import { sql } from "drizzle-orm";
import { boolean, check, pgTable, text, timestamp } from "drizzle-orm/pg-core";

// One row per hackathon (FR-18): the details organizers can change without
// editing code. Participant, attendance and content rows point at an event
// through their own event_id column, so copying an event never copies them.
export const eventsTable = pgTable("events", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  location: text("location").notNull(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  registrationOpen: boolean("registration_open").notNull().default(false),
  // Status a new registration starts in. The CHECK below holds the database
  // to the same three values the API accepts, so a row written by hand can't
  // break registration.
  initialStatus: text("initial_status", {
    enum: ["pending", "approved", "waitlisted"],
  })
    .notNull()
    .default("pending"),
  // The Discord role and private channel the bot grants for this event.
  discordRoleId: text("discord_role_id"),
  discordChannelId: text("discord_channel_id"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
}, (table) => [
  check(
    "events_initial_status_check",
    sql`${table.initialStatus} in ('pending', 'approved', 'waitlisted')`,
  ),
]);

export type HackathonEvent = typeof eventsTable.$inferSelect;
