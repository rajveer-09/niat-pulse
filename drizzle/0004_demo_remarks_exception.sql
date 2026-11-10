-- Remarks are never deleted (§9.3), with one exception: remarks on fake demo events
-- (events.source = 'demo'), so development data can be wiped before the client's real data goes in.
CREATE OR REPLACE FUNCTION remarks_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF EXISTS (SELECT 1 FROM events WHERE id = OLD.event_id AND source = 'demo') THEN
      RETURN OLD;
    END IF;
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
