-- Modular per-member authorization. Super administrators are handled as implicit all-access in the Edge Function.
CREATE TABLE IF NOT EXISTS management_private.admin_module_permissions (
  admin_id uuid NOT NULL REFERENCES management_private.admins(id) ON DELETE CASCADE,
  module_key text NOT NULL CHECK (module_key IN ('organizations','users','monitoring','portal','settings','excel','audit')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (admin_id, module_key)
);
CREATE INDEX IF NOT EXISTS admin_module_permissions_module_idx
  ON management_private.admin_module_permissions(module_key, admin_id);

CREATE OR REPLACE FUNCTION management_private.create_member_with_permissions(
  p_username text, p_password_hash text, p_module_keys text[]
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=management_private,pg_temp AS $$
DECLARE new_id uuid;
BEGIN
  IF EXISTS (SELECT 1 FROM unnest(COALESCE(p_module_keys, ARRAY[]::text[])) k
             WHERE k NOT IN ('organizations','users','monitoring','portal','settings','excel','audit')) THEN
    RAISE EXCEPTION 'invalid_module_key';
  END IF;
  INSERT INTO admins(username,password_hash,role,must_change_password,is_active,failed_attempts)
  VALUES (lower(trim(p_username)),p_password_hash,'member',true,true,0)
  RETURNING id INTO new_id;
  INSERT INTO admin_module_permissions(admin_id,module_key)
  SELECT new_id,k FROM (SELECT DISTINCT unnest(COALESCE(p_module_keys, ARRAY[]::text[])) AS k) keys;
  RETURN new_id;
END $$;

CREATE OR REPLACE FUNCTION management_private.set_admin_module_permissions(
  p_admin_id uuid, p_module_keys text[]
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=management_private,pg_temp AS $$
DECLARE target_username text; target_role text;
BEGIN
  IF EXISTS (SELECT 1 FROM unnest(COALESCE(p_module_keys, ARRAY[]::text[])) k
             WHERE k NOT IN ('organizations','users','monitoring','portal','settings','excel','audit')) THEN
    RAISE EXCEPTION 'invalid_module_key';
  END IF;
  SELECT username,role INTO target_username,target_role FROM admins WHERE id=p_admin_id FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF target_role='super_admin' OR lower(target_username) IN ('hd','pwmgmt') THEN
    RAISE EXCEPTION 'reserved_account';
  END IF;
  DELETE FROM admin_module_permissions WHERE admin_id=p_admin_id;
  INSERT INTO admin_module_permissions(admin_id,module_key)
  SELECT p_admin_id,k FROM (SELECT DISTINCT unnest(COALESCE(p_module_keys, ARRAY[]::text[])) AS k) keys;
  RETURN true;
END $$;

REVOKE ALL ON TABLE management_private.admin_module_permissions FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,DELETE ON TABLE management_private.admin_module_permissions TO service_role;
REVOKE ALL ON FUNCTION management_private.create_member_with_permissions(text,text,text[]) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION management_private.set_admin_module_permissions(uuid,text[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION management_private.create_member_with_permissions(text,text,text[]) TO service_role;
GRANT EXECUTE ON FUNCTION management_private.set_admin_module_permissions(uuid,text[]) TO service_role;

ALTER TABLE management_private.admin_module_permissions ENABLE ROW LEVEL SECURITY;
