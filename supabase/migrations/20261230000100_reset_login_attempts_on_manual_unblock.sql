CREATE OR REPLACE FUNCTION management_private.unblock_login_ip(p_id uuid,p_admin_id uuid,p_admin_username text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=management_private,pg_temp AS $$
DECLARE v_ip_hash text;
BEGIN
 UPDATE login_ip_blocks SET unblocked_at=now(),unblocked_by=p_admin_id,unblocked_by_username=p_admin_username,updated_at=now()
 WHERE id=p_id AND unblocked_at IS NULL AND blocked_until>now()
 RETURNING ip_hash INTO v_ip_hash;
 IF v_ip_hash IS NULL THEN RETURN false; END IF;
 DELETE FROM login_attempts WHERE ip_hash=v_ip_hash;
 RETURN true;
END $$;