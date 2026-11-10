-- The import screen (§12 "Import & data") runs as the signed-in person, not the owner role.
-- Remarks that come from a sheet have no author (author_id is null, §15.3), which remarks_insert
-- (0005) refuses. Ops managers and admins, who are the only people allowed to import, may add them.
CREATE POLICY remarks_insert_imported ON remarks FOR INSERT TO app_user
  WITH CHECK (author_id IS NULL AND app_role() IN ('ops_manager', 'admin'));
