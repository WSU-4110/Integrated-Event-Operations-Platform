import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const eventFeedbackDatasetsTable = pgTable("event_feedback_datasets", {
  eventId: text("event_id").primaryKey(),
  version: integer("version").notNull().default(1),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedBy: text("updated_by").notNull(),
});

export const eventFeedbackTable = pgTable(
  "event_feedback",
  {
    id: serial("id").primaryKey(),
    eventId: text("event_id")
      .notNull()
      .references(() => eventFeedbackDatasetsTable.eventId, {
        onDelete: "cascade",
      }),
    rating: integer("rating"),
    approvedForReporting: boolean("approved_for_reporting")
      .notNull()
      .default(false),
  },
  (table) => [
    index("event_feedback_event_idx").on(table.eventId),
    check(
      "event_feedback_rating_range",
      sql`${table.rating} IS NULL OR ${table.rating} BETWEEN 1 AND 5`,
    ),
  ],
);
