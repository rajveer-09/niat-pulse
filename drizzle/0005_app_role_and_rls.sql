-- Phase 3: the running app connects as a restricted role, and university-level write limits are
-- enforced in the database itself (spec §11 "Every check happens on the server", §13.4 row-level
-- security). Migrations, seeds and import scripts keep using the owner role, which bypasses RLS.
--
-- Each request's transaction sets:  app.person_id · app.role · app.university_ids ('{uuid,...}')
-- (see src/server/db/with-person.ts). Without them, every write below is refused.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    CREATE ROLE app_user NOLOGIN; -- login + password are set by scripts/setup-app-role.ts
  END IF;
END
$$;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO app_user;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
--> statement-breakpoint
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_user;
--> statement-breakpoint
-- The audit log is append-only for the app (the trigger from 0002 also blocks the owner).
REVOKE UPDATE, DELETE, TRUNCATE ON audit_log FROM app_user;
--> statement-breakpoint
REVOKE DELETE, TRUNCATE ON remarks FROM app_user;
--> statement-breakpoint
REVOKE TRUNCATE ON ALL TABLES IN SCHEMA public FROM app_user;
--> statement-breakpoint

-- Request context helpers
CREATE OR REPLACE FUNCTION app_person_id() RETURNS uuid
LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.person_id', true), '')::uuid $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_role() RETURNS text
LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.role', true), '') $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_university_ids() RETURNS uuid[]
LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('app.university_ids', true), '')::uuid[], '{}') $$;
--> statement-breakpoint

-- §11: ops and admin edit everything; a campus contact edits events whose universities are all
-- their own, and never all-campus events; leadership doesn't edit events.
CREATE OR REPLACE FUNCTION app_can_edit_event(ev_id uuid, ev_scope event_scope) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT CASE
    WHEN app_role() IN ('ops_manager', 'admin') THEN true
    WHEN app_role() = 'campus_contact' THEN
      ev_scope <> 'all' AND NOT EXISTS (
        SELECT 1 FROM event_universities eu
        WHERE eu.event_id = ev_id AND NOT (eu.university_id = ANY (app_university_ids())))
    ELSE false
  END
$$;
--> statement-breakpoint

-- events
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY events_read ON events FOR SELECT TO app_user USING (true);
--> statement-breakpoint
CREATE POLICY events_insert ON events FOR INSERT TO app_user
  WITH CHECK (app_role() IN ('ops_manager', 'admin') OR (app_role() = 'campus_contact' AND scope <> 'all'));
--> statement-breakpoint
CREATE POLICY events_update ON events FOR UPDATE TO app_user
  USING (app_can_edit_event(id, scope)) WITH CHECK (app_can_edit_event(id, scope));
--> statement-breakpoint
CREATE POLICY events_delete ON events FOR DELETE TO app_user
  USING (app_role() IN ('ops_manager', 'admin'));
--> statement-breakpoint

-- event_universities: a campus contact can only link events to their own universities
ALTER TABLE event_universities ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY event_universities_read ON event_universities FOR SELECT TO app_user USING (true);
--> statement-breakpoint
CREATE POLICY event_universities_insert ON event_universities FOR INSERT TO app_user
  WITH CHECK (app_role() IN ('ops_manager', 'admin')
    OR (app_role() = 'campus_contact' AND university_id = ANY (app_university_ids())));
--> statement-breakpoint
CREATE POLICY event_universities_delete ON event_universities FOR DELETE TO app_user
  USING (app_role() IN ('ops_manager', 'admin')
    OR (app_role() = 'campus_contact' AND university_id = ANY (app_university_ids())));
--> statement-breakpoint

-- remarks: written as yourself; campus contacts only on events at their universities; the author
-- may edit the text for 15 minutes (§9.3). Delete is not granted at all.
ALTER TABLE remarks ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY remarks_read ON remarks FOR SELECT TO app_user USING (true);
--> statement-breakpoint
CREATE POLICY remarks_insert ON remarks FOR INSERT TO app_user
  WITH CHECK (
    author_id = app_person_id() AND (
      app_role() IN ('leadership', 'ops_manager', 'admin')
      OR (app_role() = 'campus_contact' AND EXISTS (
        SELECT 1 FROM events e
        LEFT JOIN event_universities eu ON eu.event_id = e.id
        WHERE e.id = remarks.event_id
          AND (e.scope = 'all' OR eu.university_id = ANY (app_university_ids()))))));
--> statement-breakpoint
CREATE POLICY remarks_update ON remarks FOR UPDATE TO app_user
  USING (author_id = app_person_id() AND created_at > now() - interval '15 minutes')
  WITH CHECK (author_id = app_person_id());
