ALTER TYPE "public"."role" ADD VALUE 'super_admin';--> statement-breakpoint
ALTER TABLE "people" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "people" ADD COLUMN "password_hash" text;--> statement-breakpoint
-- Super admin (user request, 9 Nov 2026). For every existing policy a super admin is an admin.
CREATE OR REPLACE FUNCTION app_role() RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT CASE WHEN r = 'super_admin' THEN 'admin' ELSE r END
  FROM (SELECT nullif(current_setting('app.role', true), '') AS r) s
$$;
--> statement-breakpoint
-- The app (app_user) can never create, change, deactivate or delete a super admin, nor make
-- someone one; only the owner role (scripts) can. Their own sign-in bookkeeping (last active,
-- password hash, updated_at) may still change.
CREATE OR REPLACE FUNCTION protect_super_admin() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF current_user <> 'app_user' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF TG_OP = 'DELETE' THEN
    IF OLD.role = 'super_admin' THEN
      RAISE EXCEPTION 'The super admin can''t be removed';
    END IF;
    RETURN OLD;
  END IF;
  IF NEW.role = 'super_admin' AND (TG_OP = 'INSERT' OR OLD.role <> 'super_admin') THEN
    RAISE EXCEPTION 'Only the owner can make someone a super admin';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.role = 'super_admin' AND
     (NEW.name, NEW.role, NEW.email, NEW.whatsapp, NEW.can_sign_in, NEW.receives_messages,
      NEW.active, NEW.deactivated_at, NEW.deleted_at)
     IS DISTINCT FROM
     (OLD.name, OLD.role, OLD.email, OLD.whatsapp, OLD.can_sign_in, OLD.receives_messages,
      OLD.active, OLD.deactivated_at, OLD.deleted_at) THEN
    RAISE EXCEPTION 'The super admin can''t be changed';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER people_protect_super_admin
BEFORE INSERT OR UPDATE OR DELETE ON people
FOR EACH ROW EXECUTE FUNCTION protect_super_admin();
