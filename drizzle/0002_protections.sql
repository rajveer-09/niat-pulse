-- Protections that the schema DSL can't express. Hand-written; see spec §9.3, §12, §13.4.

-- §12 / §13.4: the audit log can't be edited or deleted by anyone, including admins and the table owner.
CREATE OR REPLACE FUNCTION audit_log_reject_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only (% blocked)', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER audit_log_no_update_delete
  BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION audit_log_reject_change();
--> statement-breakpoint
CREATE TRIGGER audit_log_no_truncate
  BEFORE TRUNCATE ON audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION audit_log_reject_change();
--> statement-breakpoint

-- §9.3: remarks are never deleted. Only the text (within 15 minutes, enforced in the app) and
-- edited_at may change; the event, author, reason and time are fixed.
CREATE OR REPLACE FUNCTION remarks_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'remarks are never deleted' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NEW.event_id IS DISTINCT FROM OLD.event_id
     OR NEW.author_id IS DISTINCT FROM OLD.author_id
     OR NEW.reason IS DISTINCT FROM OLD.reason
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'only a remark''s text can be edited' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER remarks_guard
  BEFORE UPDATE OR DELETE ON remarks
  FOR EACH ROW EXECUTE FUNCTION remarks_guard();
--> statement-breakpoint
CREATE TRIGGER remarks_no_truncate
  BEFORE TRUNCATE ON remarks
  FOR EACH STATEMENT EXECUTE FUNCTION audit_log_reject_change();
--> statement-breakpoint

-- Scope 'one' events cover exactly one university; 'several' at least two; 'all' none (covers every
-- active university). Checked at commit so an event and its links can be inserted in any order.
CREATE OR REPLACE FUNCTION events_check_scope() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  ev_id uuid;
  ev_scope event_scope;
  ev_deleted timestamptz;
  n int;
BEGIN
  ev_id := CASE WHEN TG_TABLE_NAME = 'events' THEN NEW.id ELSE COALESCE(NEW.event_id, OLD.event_id) END;
  SELECT scope, deleted_at INTO ev_scope, ev_deleted FROM events WHERE id = ev_id;
  IF NOT FOUND THEN
    RETURN NULL; -- event itself was deleted
  END IF;
  SELECT count(*) INTO n FROM event_universities WHERE event_id = ev_id;
  IF (ev_scope = 'one' AND n <> 1)
     OR (ev_scope = 'several' AND n < 2)
     OR (ev_scope = 'all' AND n <> 0) THEN
    RAISE EXCEPTION 'event % has scope % but covers % universities', ev_id, ev_scope, n
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER events_scope_matches
  AFTER INSERT OR UPDATE OF scope ON events
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION events_check_scope();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER event_universities_scope_matches
  AFTER INSERT OR UPDATE OR DELETE ON event_universities
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION events_check_scope();
