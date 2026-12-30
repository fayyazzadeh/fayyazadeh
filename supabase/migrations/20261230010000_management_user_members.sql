-- Expand management users beyond the two built-in super-admin accounts.
-- Existing hd and pwmgmt accounts remain super_admin; all new accounts are regular members.
alter table management_private.admins
  drop constraint if exists admins_username_check;

alter table management_private.admins
  add constraint admins_username_check
  check (username ~ '^[A-Za-z0-9._-]{3,32}$');

alter table management_private.admins
  add column if not exists role text not null default 'member';

update management_private.admins
set role = 'super_admin'
where username in ('hd', 'pwmgmt');

alter table management_private.admins
  add constraint admins_role_check
  check (role in ('super_admin', 'member'));

create index if not exists admins_role_active_idx
  on management_private.admins (role, is_active);
