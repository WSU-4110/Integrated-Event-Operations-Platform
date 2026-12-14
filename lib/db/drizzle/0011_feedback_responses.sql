CREATE TABLE "feedback_periods" (
	"event_id" text PRIMARY KEY NOT NULL,
	"is_open" boolean NOT NULL
);
--> statement-breakpoint
CREATE TABLE "feedback_responses" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_id" text NOT NULL,
	"registration_id" integer NOT NULL,
	"ratings" jsonb NOT NULL,
	"went_well" text,
	"improve" text,
	"reopened" boolean DEFAULT false NOT NULL,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "feedback_responses_registration_id_unique" UNIQUE("registration_id")
);
--> statement-breakpoint
ALTER TABLE "feedback_responses" ADD CONSTRAINT "feedback_responses_registration_id_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."registrations"("id") ON DELETE cascade ON UPDATE no action;