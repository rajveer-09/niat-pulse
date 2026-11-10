-- Fixes events_check_scope() from 0002: PL/pgSQL resolves NEW.event_id even on the events table
-- (which has no such column). Branch on the table name instead.
CREATE OR REPLACE FUNCTION events_check_scope() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  ev_id uuid;
  ev_scope event_scope;
  n int;
BEGIN
  IF TG_TABLE_NAME = 'events' THEN
    ev_id := NEW.id;
  ELSIF TG_OP = 'DELETE' THEN
    ev_id := OLD.event_id;
  ELSE
    ev_id := NEW.event_id;
  END IF;
  SELECT scope INTO ev_scope FROM events WHERE id = ev_id;
  IF NOT FOUND THEN
    RETURN NULL; -- the event itself was deleted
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
