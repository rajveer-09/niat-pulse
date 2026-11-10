ALTER TABLE "events" ADD COLUMN "resolved_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "resolved_by" uuid;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_resolved_by_people_id_fk" FOREIGN KEY ("resolved_by") REFERENCES "public"."people"("id") ON DELETE no action ON UPDATE no action;