import { boolean, pgTable, text, timestamp } from "drizzle-orm/pg-core";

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
  // Status a new registration starts in (pending, approved or waitlisted).
  initialStatus: text("initial_status").notNull().default("pending"),
  // The Discord role and private channel the bot grants for this event.
  discordRoleId: text("discord_role_id"),
  discordChannelId: text("discord_channel_id"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type HackathonEvent = typeof eventsTable.$inferSelect;
