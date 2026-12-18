-- SiteKanakku core schema.
-- One org per contractor business; every row carries org_id. Amounts are bigint paise (₹1 = 100).
-- Roles mirror the demo's PERM table: owner, supervisor, accountant, client.

create type public.member_role as enum ('owner', 'supervisor', 'accountant', 'client');
create type public.project_status as enum ('planning', 'ongoing', 'completed');
create type public.party_type as enum ('contractor', 'vendor');
create type public.txn_kind as enum ('receipt', 'bill', 'payment');
create type public.txn_status as enum ('approved', 'pending', 'rejected');

-- ---------------------------------------------------------------- tables

create table public.orgs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  created_at timestamptz not null default now()
);

-- A person in an org. user_id stays null until the invited phone number logs in
-- and calls claim_invites(). Phone is digits only with country code, as auth.users stores it (919840012345).
-- Removing someone sets removed_at instead of deleting the row, so entries they made keep their author.
create table public.members (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  name text not null check (length(trim(name)) > 0),
  phone text not null check (phone ~ '^[0-9]{10,15}$'),
  role public.member_role not null,
  created_at timestamptz not null default now(),
  removed_at timestamptz,
  unique (org_id, id),
  unique (org_id, user_id),
  unique (org_id, phone)
);
create index members_user_id_idx on public.members (user_id);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  name_ta text,
  loc text not null default '',
  loc_ta text,
  client_name text not null default '',
  budget_paise bigint not null default 0 check (budget_paise >= 0),
  status public.project_status not null default 'planning',
  start_date date not null default current_date,
  end_date date,
  created_at timestamptz not null default now(),
  unique (org_id, id)
);

-- Supervisors and clients only see the sites listed here; owners and accountants see all.
create table public.member_sites (
  org_id uuid not null,
  member_id uuid not null,
  project_id uuid not null,
  primary key (member_id, project_id),
  foreign key (org_id, member_id) references public.members (org_id, id) on delete cascade,
  foreign key (org_id, project_id) references public.projects (org_id, id) on delete cascade
);

-- Client payment schedule ("stages").
create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  project_id uuid not null,
  label text not null check (length(trim(label)) > 0),
  amount_paise bigint not null check (amount_paise > 0),
  due_date date not null,
  paid boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (org_id, project_id) references public.projects (org_id, id) on delete cascade
);
create index milestones_project_idx on public.milestones (project_id);

-- Contractors and suppliers.
create table public.parties (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs (id) on delete cascade,
  type public.party_type not null,
  name text not null check (length(trim(name)) > 0),
  trade text not null default '',
  phone text not null default '',
  created_at timestamptz not null default now(),
  unique (org_id, id)
);

create table public.txns (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  project_id uuid not null,
  party_id uuid,
  kind public.txn_kind not null,
  amount_paise bigint not null check (amount_paise > 0), -- incl. GST
  gst_rate smallint not null default 0 check (gst_rate in (0, 5, 12, 18, 28)),
  txn_date date not null default current_date,
  note text not null default '',
  status public.txn_status not null default 'approved', -- set by trigger, never trusted from the client
  created_by uuid not null,
  created_at timestamptz not null default now(),
  -- Receipts come from the client, so they have no party; bills and payments always do.
  check ((kind = 'receipt') = (party_id is null)),
  unique (org_id, id),
  foreign key (org_id, project_id) references public.projects (org_id, id) on delete cascade,
  foreign key (org_id, party_id) references public.parties (org_id, id) on delete restrict,
  -- Deferred so deleting an org can cascade members and txns in either order.
  foreign key (org_id, created_by) references public.members (org_id, id) deferrable initially deferred
);
create index txns_project_idx on public.txns (project_id, txn_date desc);
create index txns_party_idx on public.txns (party_id);
create index txns_pending_idx on public.txns (org_id) where status = 'pending';

-- Supervisors can't edit saved entries; they ask the owner to correct them.
create table public.correction_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  txn_id uuid not null,
  created_by uuid not null,
  body text not null check (length(trim(body)) > 0),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  foreign key (org_id, txn_id) references public.txns (org_id, id) on delete cascade,
  foreign key (org_id, created_by) references public.members (org_id, id) deferrable initially deferred
);

-- Append-only. Written only by triggers; no client write policies.
create table public.audit_log (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.orgs (id) on delete cascade,
  at timestamptz not null default now(),
  actor uuid, -- members.id; null for server-side changes
  action text not null, -- insert | update | delete
  entity text not null, -- table name
  entity_id uuid,
  data jsonb not null default '{}'
);
create index audit_log_org_at_idx on public.audit_log (org_id, at desc);

-- ---------------------------------------------------------------- helpers
-- SECURITY DEFINER so policies can look up the caller's membership without
-- recursing into the members table's own policies. Kept out of the API schema.

create schema if not exists private;
grant usage on schema private to authenticated;

create function private.member_id(p_org uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.members where org_id = p_org and user_id = (select auth.uid()) and removed_at is null
$$;

create function private.role_in(p_org uuid) returns public.member_role
language sql stable security definer set search_path = '' as $$
  select role from public.members where org_id = p_org and user_id = (select auth.uid()) and removed_at is null
$$;

create function private.has_role(p_org uuid, variadic p_roles public.member_role[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.role_in(p_org) = any (p_roles), false)
$$;

create function private.can_see_project(p_org uuid, p_project uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    where m.org_id = p_org and m.user_id = (select auth.uid()) and m.removed_at is null
      and (m.role in ('owner', 'accountant')
           or exists (select 1 from public.member_sites s where s.member_id = m.id and s.project_id = p_project))
  )
$$;

grant execute on all functions in schema private to authenticated;

-- ---------------------------------------------------------------- row level security

alter table public.orgs enable row level security;
alter table public.members enable row level security;
alter table public.projects enable row level security;
alter table public.member_sites enable row level security;
alter table public.milestones enable row level security;
alter table public.parties enable row level security;
alter table public.txns enable row level security;
alter table public.correction_requests enable row level security;
alter table public.audit_log enable row level security;

-- orgs: created through create_org(); members can read, owners can rename.
create policy orgs_select on public.orgs for select to authenticated
  using (private.member_id(id) is not null);
create policy orgs_update on public.orgs for update to authenticated
  using (private.has_role(id, 'owner'));

-- members: owners and accountants see the team; everyone sees themselves. Owners manage.
-- "Remove member" in the app is an update of removed_at; hard delete only works for someone with no entries.
create policy members_select on public.members for select to authenticated
  using (private.member_id(org_id) = id or private.has_role(org_id, 'owner', 'accountant'));
create policy members_insert on public.members for insert to authenticated
  with check (private.has_role(org_id, 'owner'));
create policy members_update on public.members for update to authenticated
  using (private.has_role(org_id, 'owner'));
create policy members_delete on public.members for delete to authenticated
  using (private.has_role(org_id, 'owner'));

create policy member_sites_select on public.member_sites for select to authenticated
  using (member_id = private.member_id(org_id) or private.has_role(org_id, 'owner', 'accountant'));
create policy member_sites_write on public.member_sites for all to authenticated
  using (private.has_role(org_id, 'owner')) with check (private.has_role(org_id, 'owner'));

-- projects: visible per site assignment; owners manage.
create policy projects_select on public.projects for select to authenticated
  using (private.can_see_project(org_id, id));
create policy projects_write on public.projects for all to authenticated
  using (private.has_role(org_id, 'owner')) with check (private.has_role(org_id, 'owner'));

-- milestones are client money: hidden from supervisors.
create policy milestones_select on public.milestones for select to authenticated
  using (private.can_see_project(org_id, project_id) and not private.has_role(org_id, 'supervisor'));
create policy milestones_write on public.milestones for all to authenticated
  using (private.has_role(org_id, 'owner')) with check (private.has_role(org_id, 'owner'));

-- parties: not visible to clients. Owners and supervisors can add; only owners change or remove.
create policy parties_select on public.parties for select to authenticated
  using (private.has_role(org_id, 'owner', 'supervisor', 'accountant'));
create policy parties_insert on public.parties for insert to authenticated
  with check (private.has_role(org_id, 'owner', 'supervisor'));
create policy parties_update on public.parties for update to authenticated
  using (private.has_role(org_id, 'owner'));
create policy parties_delete on public.parties for delete to authenticated
  using (private.has_role(org_id, 'owner'));

-- txns
--   owner/accountant: everything on their sites (accountant read-only)
--   supervisor: bills and payments on assigned sites, never receipts
--   client: approved receipts on their own site
create policy txns_select on public.txns for select to authenticated
  using (
    private.can_see_project(org_id, project_id) and (
      private.has_role(org_id, 'owner', 'accountant')
      or (private.has_role(org_id, 'supervisor') and kind <> 'receipt')
      or (private.has_role(org_id, 'client') and kind = 'receipt' and status = 'approved')
    )
  );
create policy txns_insert on public.txns for insert to authenticated
  with check (
    created_by = private.member_id(org_id)
    and private.can_see_project(org_id, project_id)
    and (private.has_role(org_id, 'owner')
         or (private.has_role(org_id, 'supervisor') and kind <> 'receipt'))
  );
create policy txns_update on public.txns for update to authenticated
  using (private.has_role(org_id, 'owner'));
-- Owners delete anything; supervisors undo their own entry within 15 minutes of the server timestamp.
create policy txns_delete on public.txns for delete to authenticated
  using (
    private.has_role(org_id, 'owner')
    or (private.has_role(org_id, 'supervisor')
        and created_by = private.member_id(org_id)
        and created_at > now() - interval '15 minutes')
  );

create policy requests_select on public.correction_requests for select to authenticated
  using (created_by = private.member_id(org_id) or private.has_role(org_id, 'owner'));
create policy requests_insert on public.correction_requests for insert to authenticated
  with check (
    created_by = private.member_id(org_id)
    and private.has_role(org_id, 'owner', 'supervisor')
    and exists (select 1 from public.txns t where t.id = txn_id) -- must be a txn the caller can see
  );
create policy requests_update on public.correction_requests for update to authenticated
  using (private.has_role(org_id, 'owner'));
create policy requests_delete on public.correction_requests for delete to authenticated
  using (private.has_role(org_id, 'owner'));

create policy audit_select on public.audit_log for select to authenticated
  using (private.has_role(org_id, 'owner'));

-- ---------------------------------------------------------------- business rules

-- Supervisor payments above ₹25,000 wait for owner approval (APPROVAL_LIMIT_PAISE in app/src/lib/permissions.ts).
-- Status and timestamps are always set here, whatever the client sent.
create function private.txns_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.created_at := now();
  if private.role_in(new.org_id) = 'supervisor' and new.kind = 'payment' and new.amount_paise > 2500000 then
    new.status := 'pending';
  elsif auth.uid() is not null then
    new.status := 'approved';
  end if;
  return new;
end $$;
create trigger txns_before_insert before insert on public.txns
  for each row execute function private.txns_before_insert();

-- Ownership fields never change after insert.
create function private.txns_before_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.org_id := old.org_id;
  new.created_by := old.created_by;
  new.created_at := old.created_at;
  return new;
end $$;
create trigger txns_before_update before update on public.txns
  for each row execute function private.txns_before_update();

-- An org must always keep at least one owner with a login.
create function private.members_keep_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'owner' and old.removed_at is null
     and (tg_op = 'DELETE' or new.role <> 'owner' or new.user_id is null or new.removed_at is not null)
     and not exists (select 1 from public.members m
                     where m.org_id = old.org_id and m.id <> old.id and m.role = 'owner'
                       and m.user_id is not null and m.removed_at is null)
     and exists (select 1 from public.orgs o where o.id = old.org_id) -- allow org deletion to cascade
  then
    raise exception 'An organisation needs at least one owner' using errcode = 'check_violation';
  end if;
  return coalesce(new, old);
end $$;
create trigger members_keep_owner before update or delete on public.members
  for each row execute function private.members_keep_owner();

-- ---------------------------------------------------------------- audit log

create function private.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  r jsonb := to_jsonb(coalesce(new, old));
  v_org uuid := coalesce((r ->> 'org_id')::uuid, (r ->> 'id')::uuid);
begin
  -- Rows removed by an org deletion cascade have nowhere to log to.
  if not exists (select 1 from public.orgs where id = v_org) then
    return coalesce(new, old);
  end if;
  insert into public.audit_log (org_id, actor, action, entity, entity_id, data)
  values (
    v_org,
    private.member_id(v_org),
    lower(tg_op),
    tg_table_name,
    (r ->> 'id')::uuid,
    case tg_op
      when 'UPDATE' then jsonb_build_object('old', to_jsonb(old), 'new', to_jsonb(new))
      else r
    end
  );
  return coalesce(new, old);
end $$;

create trigger audit_txns after insert or update or delete on public.txns
  for each row execute function private.audit();
create trigger audit_members after insert or update or delete on public.members
  for each row execute function private.audit();
create trigger audit_projects after insert or update or delete on public.projects
  for each row execute function private.audit();
create trigger audit_milestones after insert or update or delete on public.milestones
  for each row execute function private.audit();
create trigger audit_parties after insert or update or delete on public.parties
  for each row execute function private.audit();
create trigger audit_requests after insert or update or delete on public.correction_requests
  for each row execute function private.audit();

-- ---------------------------------------------------------------- RPCs

-- Sign-up path: create a business and make the caller its owner, in one transaction.
create function public.create_org(p_org_name text, p_my_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid;
  v_phone text := (select phone from auth.users where id = auth.uid() and phone_confirmed_at is not null);
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if v_phone is null then raise exception 'Verify your phone number first'; end if;
  insert into public.orgs (name) values (p_org_name) returning id into v_org;
  insert into public.members (org_id, user_id, name, phone, role)
  values (v_org, auth.uid(), p_my_name, v_phone, 'owner');
  return v_org;
end $$;

-- After OTP login: attach any pending invites for the caller's phone number.
-- Only a verified phone counts, or anyone could sign up with a team member's number.
create function public.claim_invites() returns setof uuid
language sql security definer set search_path = '' as $$
  update public.members m set user_id = auth.uid()
  from auth.users u
  where u.id = auth.uid() and u.phone_confirmed_at is not null
    and m.user_id is null and m.removed_at is null and m.phone = u.phone
  returning m.org_id
$$;

revoke execute on function public.create_org(text, text) from public, anon;
revoke execute on function public.claim_invites() from public, anon;
grant execute on function public.create_org(text, text) to authenticated;
grant execute on function public.claim_invites() to authenticated;
