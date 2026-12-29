-- Login IP protection: atomic rolling-window rate limit and encrypted block history.
CREATE TABLE IF NOT EXISTS management_private.security_config (
  config_key text PRIMARY KEY, value_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
-- The secret hash is provisioned out-of-band; the reversible secret exists only in Vercel Preview env.
CREATE TABLE IF NOT EXISTS management_private.login_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, ip_hash text NOT NULL, attempted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS login_attempts_ip_time_idx ON management_private.login_attempts(ip_hash,attempted_at DESC);
CREATE TABLE IF NOT EXISTS management_private.login_ip_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), ip_hash text NOT NULL UNIQUE, ip_encrypted text NOT NULL,
  blocked_at timestamptz NOT NULL DEFAULT now(), blocked_until timestamptz NOT NULL, failed_attempts integer NOT NULL,
  unblocked_at timestamptz, unblocked_by uuid REFERENCES management_private.admins(id) ON DELETE SET NULL,
  unblocked_by_username text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE OR REPLACE FUNCTION management_private.login_ip_status(p_ip_hash text)
RETURNS TABLE(is_blocked boolean,blocked_until timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=management_private,pg_temp AS $$
BEGIN
 RETURN QUERY SELECT EXISTS(SELECT 1 FROM login_ip_blocks b WHERE b.ip_hash=p_ip_hash AND b.unblocked_at IS NULL AND b.blocked_until>now()),
 (SELECT b.blocked_until FROM login_ip_blocks b WHERE b.ip_hash=p_ip_hash AND b.unblocked_at IS NULL AND b.blocked_until>now() ORDER BY b.blocked_at DESC LIMIT 1);
END $$;
CREATE OR REPLACE FUNCTION management_private.record_login_ip_failure(p_ip_hash text,p_ip_encrypted text)
RETURNS TABLE(is_blocked boolean,blocked_until timestamptz,failed_attempts integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=management_private,pg_temp AS $$
DECLARE n integer; u timestamptz;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(p_ip_hash,0));
 DELETE FROM login_attempts WHERE attempted_at<now()-interval '10 minutes';
 INSERT INTO login_attempts(ip_hash) VALUES(p_ip_hash);
 SELECT count(*) INTO n FROM login_attempts WHERE ip_hash=p_ip_hash AND attempted_at>=now()-interval '10 minutes';
 IF n>=10 THEN
  u:=now()+interval '30 minutes';
  INSERT INTO login_ip_blocks(ip_hash,ip_encrypted,blocked_until,failed_attempts) VALUES(p_ip_hash,p_ip_encrypted,u,n)
  ON CONFLICT(ip_hash) DO UPDATE SET ip_encrypted=EXCLUDED.ip_encrypted,blocked_at=now(),blocked_until=EXCLUDED.blocked_until,
   failed_attempts=EXCLUDED.failed_attempts,unblocked_at=NULL,unblocked_by=NULL,unblocked_by_username=NULL,updated_at=now();
 END IF;
 RETURN QUERY SELECT (n>=10),CASE WHEN n>=10 THEN u ELSE NULL END,n;
END $$;
CREATE OR REPLACE FUNCTION management_private.unblock_login_ip(p_id uuid,p_admin_id uuid,p_admin_username text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=management_private,pg_temp AS $$
BEGIN
 UPDATE login_ip_blocks SET unblocked_at=now(),unblocked_by=p_admin_id,unblocked_by_username=p_admin_username,updated_at=now()
 WHERE id=p_id AND unblocked_at IS NULL AND blocked_until>now();
 RETURN FOUND;
END $$;
REVOKE ALL ON TABLE management_private.security_config,management_private.login_attempts,management_private.login_ip_blocks FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION management_private.login_ip_status(text),management_private.record_login_ip_failure(text,text),management_private.unblock_login_ip(uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA management_private TO service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON management_private.security_config,management_private.login_attempts,management_private.login_ip_blocks TO service_role;
GRANT USAGE,SELECT ON SEQUENCE management_private.login_attempts_id_seq TO service_role;
GRANT EXECUTE ON FUNCTION management_private.login_ip_status(text),management_private.record_login_ip_failure(text,text),management_private.unblock_login_ip(uuid,uuid,text) TO service_role;
