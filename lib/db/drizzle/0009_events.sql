CREATE TABLE "events" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"location" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"registration_open" boolean DEFAULT false NOT NULL,
	"initial_status" text DEFAULT 'pending' NOT NULL,
	"discord_role_id" text,
	"discord_channel_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "events_initial_status_check" CHECK ("events"."initial_status" in ('pending', 'approved', 'waitlisted'))
);
