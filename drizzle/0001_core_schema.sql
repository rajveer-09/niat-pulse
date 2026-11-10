CREATE TYPE "public"."audience" AS ENUM('all', 'selected');--> statement-breakpoint
CREATE TYPE "public"."category" AS ENUM('academic', 'cocurricular', 'extracurricular', 'holiday');--> statement-breakpoint
CREATE TYPE "public"."channel" AS ENUM('email', 'whatsapp', 'in_app');--> statement-breakpoint
CREATE TYPE "public"."date_precision" AS ENUM('day', 'week', 'none');--> statement-breakpoint
CREATE TYPE "public"."delivery_status" AS ENUM('queued', 'sending', 'sent', 'delivered', 'failed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."event_mode" AS ENUM('campus', 'online');--> statement-breakpoint
CREATE TYPE "public"."event_scope" AS ENUM('one', 'several', 'all');--> statement-breakpoint
CREATE TYPE "public"."event_source" AS ENUM('app', 'import', 'demo');--> statement-breakpoint
CREATE TYPE "public"."import_change_op" AS ENUM('insert', 'update', 'batch_on');--> statement-breakpoint
CREATE TYPE "public"."keyword_source" AS ENUM('seed', 'correction');--> statement-breakpoint
CREATE TYPE "public"."recorded_status" AS ENUM('done', 'didnt_happen', 'rescheduled');--> statement-breakpoint
CREATE TYPE "public"."remark_reason" AS ENUM('rescheduled', 'cancelled', 'faculty_unavailable', 'students_unavailable', 'university_holiday', 'venue_issue', 'other');--> statement-breakpoint
CREATE TYPE "public"."role" AS ENUM('leadership', 'campus_contact', 'ops_manager', 'admin');--> statement-breakpoint
CREATE TABLE "event_universities" (
	"event_id" uuid NOT NULL,
	"university_id" uuid NOT NULL,
	CONSTRAINT "event_universities_event_id_university_id_pk" PRIMARY KEY("event_id","university_id")
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"scope" "event_scope" DEFAULT 'one' NOT NULL,
	"batch" smallint,
	"title" text NOT NULL,
	"category" "category" NOT NULL,
	"is_external" boolean DEFAULT false NOT NULL,
	"start_date" date,
	"end_date" date,
	"date_precision" date_precision DEFAULT 'day' NOT NULL,
	"mode" "event_mode" DEFAULT 'campus' NOT NULL,
	"audience" "audience" DEFAULT 'all' NOT NULL,
	"audience_note" text,
	"notes" text,
	"recorded_status" "recorded_status",
	"rescheduled_to_id" uuid,
	"group_id" uuid,
	"source" "event_source" DEFAULT 'app' NOT NULL,
	"import_id" uuid,
	"edited_in_app_at" timestamp with time zone,
	"created_by" uuid,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	"deleted_reason" text,
	CONSTRAINT "events_title_length" CHECK (char_length("events"."title") between 1 and 1000),
	CONSTRAINT "events_notes_length" CHECK ("events"."notes" is null or char_length("events"."notes") <= 1000),
	CONSTRAINT "events_audience_note_length" CHECK ("events"."audience_note" is null or char_length("events"."audience_note") <= 1000),
	CONSTRAINT "events_dates_match_precision" CHECK (("events"."date_precision" = 'none') = ("events"."start_date" is null and "events"."end_date" is null)
          and ("events"."start_date" is null) = ("events"."end_date" is null)),
	CONSTRAINT "events_dates_ordered" CHECK ("events"."start_date" <= "events"."end_date"),
	CONSTRAINT "events_batch_valid" CHECK ("events"."batch" is null or "events"."batch" between 2000 and 2100),
	CONSTRAINT "events_deleted_has_reason" CHECK ("events"."deleted_at" is null or "events"."deleted_reason" is not null)
);
--> statement-breakpoint
CREATE TABLE "notes" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"title" text NOT NULL,
	"type" text NOT NULL,
	"category" "category",
	"is_external" boolean DEFAULT false NOT NULL,
	"when_text" text NOT NULL,
	"start_date" date,
	"end_date" date,
	"audience" text,
	"detail" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	"linked_event_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notes_title_length" CHECK (char_length("notes"."title") between 1 and 1000),
	CONSTRAINT "notes_dates_ordered" CHECK ("notes"."start_date" <= "notes"."end_date")
);
--> statement-breakpoint
CREATE TABLE "remarks" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"event_id" uuid NOT NULL,
	"author_id" uuid,
	"text" text NOT NULL,
	"reason" "remark_reason",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"edited_at" timestamp with time zone,
	CONSTRAINT "remarks_text_length" CHECK (char_length("remarks"."text") between 1 and 1000)
);
--> statement-breakpoint
CREATE TABLE "otp_codes" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"person_id" uuid NOT NULL,
	"channel" "channel" NOT NULL,
	"code_hash" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "people" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"name" text NOT NULL,
	"role" "role" NOT NULL,
	"email" text,
	"whatsapp" text,
	"can_sign_in" boolean DEFAULT false NOT NULL,
	"receives_messages" boolean DEFAULT true NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"last_active_at" timestamp with time zone,
	"deactivated_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "people_email_lowercase" CHECK ("people"."email" = lower("people"."email")),
	CONSTRAINT "people_whatsapp_e164" CHECK ("people"."whatsapp" ~ '^\+[1-9][0-9]{7,14}$'),
	CONSTRAINT "people_contact_for_sign_in" CHECK (not "people"."can_sign_in" or "people"."email" is not null or "people"."whatsapp" is not null)
);
--> statement-breakpoint
CREATE TABLE "person_universities" (
	"person_id" uuid NOT NULL,
	"university_id" uuid NOT NULL,
	CONSTRAINT "person_universities_person_id_university_id_pk" PRIMARY KEY("person_id","university_id")
);
--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"locked_until" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"token_hash" text NOT NULL,
	"person_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"person_id" uuid,
	"action" text NOT NULL,
	"object_type" text NOT NULL,
	"object_id" text,
	"before" jsonb,
	"after" jsonb,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "category_keywords" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"keyword" text NOT NULL,
	"category" "category" NOT NULL,
	"is_external" boolean DEFAULT false NOT NULL,
	"priority" smallint DEFAULT 0 NOT NULL,
	"source" "keyword_source" DEFAULT 'seed' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "category_keywords_lowercase" CHECK ("category_keywords"."keyword" = lower("category_keywords"."keyword"))
);
--> statement-breakpoint
CREATE TABLE "import_changes" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"import_id" uuid NOT NULL,
	"op" "import_change_op" NOT NULL,
	"object_id" uuid NOT NULL,
	"batch" smallint,
	"before" jsonb,
	"after" jsonb
);
--> statement-breakpoint
CREATE TABLE "imports" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"file_name" text NOT NULL,
	"batch" smallint,
	"imported_by" uuid,
	"imported_at" timestamp with time zone DEFAULT now() NOT NULL,
	"summary" jsonb NOT NULL,
	"undone_at" timestamp with time zone,
	"undone_by" uuid
);
--> statement-breakpoint
CREATE TABLE "notification_deliveries" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"notification_id" uuid NOT NULL,
	"recipient_id" uuid NOT NULL,
	"channel" "channel" NOT NULL,
	"send_after" timestamp with time zone NOT NULL,
	"status" "delivery_status" DEFAULT 'queued' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"provider_message_id" text,
	"sent_at" timestamp with time zone,
	"read_at" timestamp with time zone,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"event_id" uuid,
	"sender_id" uuid,
	"rule" text NOT NULL,
	"template" text NOT NULL,
	"dedupe_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "universities" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"city" text,
	"state" text,
	"working_days" smallint[] DEFAULT '{1,2,3,4,5,6}'::smallint[] NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "universities_working_days_valid" CHECK ("universities"."working_days" <@ '{1,2,3,4,5,6,7}'::smallint[])
);
--> statement-breakpoint
CREATE TABLE "university_aliases" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"university_id" uuid NOT NULL,
	"alias" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "university_batches" (
	"university_id" uuid NOT NULL,
	"batch" smallint NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "university_batches_university_id_batch_pk" PRIMARY KEY("university_id","batch"),
	CONSTRAINT "university_batches_batch_valid" CHECK ("university_batches"."batch" between 2000 and 2100)
);
--> statement-breakpoint
ALTER TABLE "event_universities" ADD CONSTRAINT "event_universities_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_universities" ADD CONSTRAINT "event_universities_university_id_universities_id_fk" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_rescheduled_to_id_events_id_fk" FOREIGN KEY ("rescheduled_to_id") REFERENCES "public"."events"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_created_by_people_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."people"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_updated_by_people_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."people"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_deleted_by_people_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."people"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notes" ADD CONSTRAINT "notes_linked_event_id_events_id_fk" FOREIGN KEY ("linked_event_id") REFERENCES "public"."events"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "remarks" ADD CONSTRAINT "remarks_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "remarks" ADD CONSTRAINT "remarks_author_id_people_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."people"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "otp_codes" ADD CONSTRAINT "otp_codes_person_id_people_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."people"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "person_universities" ADD CONSTRAINT "person_universities_person_id_people_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."people"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "person_universities" ADD CONSTRAINT "person_universities_university_id_universities_id_fk" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_person_id_people_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."people"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_person_id_people_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."people"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_changes" ADD CONSTRAINT "import_changes_import_id_imports_id_fk" FOREIGN KEY ("import_id") REFERENCES "public"."imports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "imports" ADD CONSTRAINT "imports_imported_by_people_id_fk" FOREIGN KEY ("imported_by") REFERENCES "public"."people"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "imports" ADD CONSTRAINT "imports_undone_by_people_id_fk" FOREIGN KEY ("undone_by") REFERENCES "public"."people"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_notification_id_notifications_id_fk" FOREIGN KEY ("notification_id") REFERENCES "public"."notifications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_recipient_id_people_id_fk" FOREIGN KEY ("recipient_id") REFERENCES "public"."people"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_sender_id_people_id_fk" FOREIGN KEY ("sender_id") REFERENCES "public"."people"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "university_aliases" ADD CONSTRAINT "university_aliases_university_id_universities_id_fk" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "university_batches" ADD CONSTRAINT "university_batches_university_id_universities_id_fk" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "event_universities_university_idx" ON "event_universities" USING btree ("university_id");--> statement-breakpoint
CREATE INDEX "events_dates_idx" ON "events" USING btree ("start_date","end_date") WHERE "events"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "events_group_idx" ON "events" USING btree ("group_id");--> statement-breakpoint
CREATE INDEX "events_import_idx" ON "events" USING btree ("import_id");--> statement-breakpoint
CREATE INDEX "remarks_event_idx" ON "remarks" USING btree ("event_id","created_at");--> statement-breakpoint
CREATE INDEX "otp_codes_person_idx" ON "otp_codes" USING btree ("person_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "people_email_key" ON "people" USING btree ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "people_whatsapp_key" ON "people" USING btree ("whatsapp");--> statement-breakpoint
CREATE INDEX "person_universities_university_idx" ON "person_universities" USING btree ("university_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sessions_token_hash_key" ON "sessions" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "sessions_person_idx" ON "sessions" USING btree ("person_id");--> statement-breakpoint
CREATE INDEX "audit_log_object_idx" ON "audit_log" USING btree ("object_type","object_id");--> statement-breakpoint
CREATE INDEX "audit_log_person_idx" ON "audit_log" USING btree ("person_id","at");--> statement-breakpoint
CREATE INDEX "audit_log_at_idx" ON "audit_log" USING btree ("at");--> statement-breakpoint
CREATE UNIQUE INDEX "category_keywords_keyword_key" ON "category_keywords" USING btree ("keyword");--> statement-breakpoint
CREATE INDEX "import_changes_import_idx" ON "import_changes" USING btree ("import_id");--> statement-breakpoint
CREATE INDEX "notification_deliveries_due_idx" ON "notification_deliveries" USING btree ("send_after") WHERE "notification_deliveries"."status" = 'queued';--> statement-breakpoint
CREATE INDEX "notification_deliveries_recipient_idx" ON "notification_deliveries" USING btree ("recipient_id","created_at");--> statement-breakpoint
CREATE INDEX "notifications_event_idx" ON "notifications" USING btree ("event_id");--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_dedupe_key" ON "notifications" USING btree ("dedupe_key");--> statement-breakpoint
CREATE UNIQUE INDEX "universities_slug_key" ON "universities" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "universities_name_key" ON "universities" USING btree (lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "university_aliases_alias_key" ON "university_aliases" USING btree ("alias");--> statement-breakpoint
CREATE INDEX "university_aliases_university_idx" ON "university_aliases" USING btree ("university_id");--> statement-breakpoint
ALTER TABLE "settings" ADD CONSTRAINT "settings_updated_by_people_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."people"("id") ON DELETE no action ON UPDATE no action;