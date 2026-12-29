-- The table is private and only service_role has grants; service_role bypasses RLS.
ALTER TABLE management_private.admin_module_permissions ENABLE ROW LEVEL SECURITY;
