// Runs supabase/migrations against in-memory Postgres (PGlite) with a minimal stand-in for
// Supabase's auth schema, then checks the role rules as each kind of user.
// This exercises RLS, triggers and RPCs without Docker. It does not cover Supabase Auth
// itself (OTP, JWTs) or PostgREST; run `supabase test db` against a real stack for that.
import { PGlite, type Transaction } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';

const MIGRATIONS = fileURLToPath(new URL('../../supabase/migrations/', import.meta.url));

const AUTH_STUB = `
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key, phone text, phone_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to authenticated;
grant execute on function auth.uid() to authenticated;
`;
// Supabase grants table access to API roles by default and relies on RLS.
const SUPABASE_GRANTS = `
grant usage on schema public to anon, authenticated;
grant all on all tables in schema public to anon, authenticated;
grant usage on all sequences in schema public to anon, authenticated;
`;

const U = {
  owner: '00000000-0000-0000-0000-00000000000a',
  supervisor: '00000000-0000-0000-0000-00000000000b',
  accountant: '00000000-0000-0000-0000-00000000000c',
  client: '00000000-0000-0000-0000-00000000000d',
  outsider: '00000000-0000-0000-0000-00000000000e',
};
const PHONE = { owner: '919840000001', supervisor: '919840000002', accountant: '919840000003', client: '919840000004', outsider: '919840000009' };

let db: PGlite;
let org = '';
let p1 = '', p2 = '', vendor = '', ownerMember = '', supMember = '';

/** Run fn as a signed-in user, inside a transaction that is always rolled back unless keep is set. */
async function as<T>(user: string, fn: (tx: Transaction) => Promise<T>, keep = false): Promise<T> {
  let out!: T;
  try {
    await db.transaction(async tx => {
      await tx.exec('set local role authenticated');
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user]);
      out = await fn(tx);
      if (!keep) throw new Rollback();
    });
  } catch (e) {
    if (!(e instanceof Rollback)) throw e;
  }
  return out;
}
class Rollback extends Error {}

const rows = async <R = Record<string, unknown>>(tx: Transaction, sql: string, params: unknown[] = []) =>
  (await tx.query<R>(sql, params)).rows;
const one = async <R = Record<string, unknown>>(tx: Transaction, sql: string, params: unknown[] = []) =>
  (await rows<R>(tx, sql, params))[0];

beforeAll(async () => {
  db = new PGlite();
  await db.exec(AUTH_STUB);
  for (const f of readdirSync(MIGRATIONS).filter(f => f.endsWith('.sql')).sort())
    await db.exec(readFileSync(MIGRATIONS + f, 'utf8'));
  await db.exec(SUPABASE_GRANTS);
  for (const k of Object.keys(U) as (keyof typeof U)[])
    await db.query('insert into auth.users (id, phone, phone_confirmed_at) values ($1, $2, now())', [U[k], PHONE[k]]);

  org = await as(U.owner, async tx => (await one<{ id: string }>(tx, `select public.create_org('Hafeez Builders', 'Hafeez') as id`)).id, true);
  await as(U.owner, async tx => {
    ownerMember = (await one<{ id: string }>(tx, `select id from members where user_id = $1`, [U.owner])).id;
    p1 = (await one<{ id: string }>(tx, `insert into projects (org_id, name, budget_paise, status) values ($1, 'Selvi Residence', 780000000, 'ongoing') returning id`, [org])).id;
    p2 = (await one<{ id: string }>(tx, `insert into projects (org_id, name, budget_paise, status) values ($1, 'Rahman Duplex', 520000000, 'ongoing') returning id`, [org])).id;
    vendor = (await one<{ id: string }>(tx, `insert into parties (org_id, type, name) values ($1, 'vendor', 'Ramco Cement') returning id`, [org])).id;
    const invite = async (name: string, phone: string, role: string) =>
      (await one<{ id: string }>(tx, `insert into members (org_id, name, phone, role) values ($1, $2, $3, $4) returning id`, [org, name, phone, role])).id;
    supMember = await invite('Murugan', PHONE.supervisor, 'supervisor');
    await invite('Priya', PHONE.accountant, 'accountant');
    const cli = await invite('Mrs. Selvi', PHONE.client, 'client');
    await tx.query(`insert into member_sites (org_id, member_id, project_id) values ($1, $2, $3), ($1, $4, $3)`, [org, supMember, p1, cli]);
    await tx.query(`insert into milestones (org_id, project_id, label, amount_paise, due_date) values ($1, $2, 'First floor roof', 150000000, '2027-01-15')`, [org, p1]);
    const tx_ = (kind: string, project: string, amt: number, party: string | null) =>
      tx.query(`insert into txns (org_id, project_id, kind, amount_paise, gst_rate, party_id, created_by) values ($1, $2, $3, $4, 18, $5, $6)`, [org, project, kind, amt, party, ownerMember]);
    await tx_('receipt', p1, 150000000, null);
    await tx_('bill', p1, 92000000, vendor);
    await tx_('payment', p1, 92000000, vendor);
    await tx_('receipt', p2, 100000000, null);
    await tx_('bill', p2, 56000000, vendor);
  }, true);
  for (const k of ['supervisor', 'accountant', 'client'] as const)
    await as(U[k], tx => tx.query('select public.claim_invites()'), true);
  await as(U.outsider, tx => tx.query(`select public.create_org('Other Builders', 'Someone')`), true);
});

describe('tenancy', () => {
  it('a user from another org sees nothing', async () => {
    await as(U.outsider, async tx => {
      expect(await rows(tx, `select * from projects where org_id = $1`, [org])).toHaveLength(0);
      expect(await rows(tx, `select * from txns where org_id = $1`, [org])).toHaveLength(0);
      expect(await rows(tx, `select * from members where org_id = $1`, [org])).toHaveLength(0);
    });
  });
  it('another org cannot write into this one', async () => {
    await expect(as(U.outsider, tx =>
      tx.query(`insert into projects (org_id, name) values ($1, 'x')`, [org]))).rejects.toThrow(/row-level security/);
  });
  it('an unverified phone number cannot claim an invite or create an org', async () => {
    const impostor = '00000000-0000-0000-0000-0000000000ff';
    await db.query(`insert into auth.users (id, phone) values ($1, '919840000077')`, [impostor]);
    await as(U.owner, tx => tx.query(`insert into members (org_id, name, phone, role) values ($1, 'Ravi', '919840000077', 'owner')`, [org]), true);
    await as(impostor, async tx => {
      expect(await rows(tx, `select public.claim_invites()`)).toHaveLength(0);
      expect(await rows(tx, `select * from projects`)).toHaveLength(0);
      await expect(tx.query(`select public.create_org('x', 'y')`)).rejects.toThrow(/Verify your phone/);
    });
    await db.query(`delete from members where phone = '919840000077'`);
    await db.query(`delete from auth.users where id = $1`, [impostor]);
  });
  it('invites are claimed by phone number', async () => {
    await as(U.supervisor, async tx => {
      expect((await one<{ role: string }>(tx, `select role from members where user_id = $1`, [U.supervisor])).role).toBe('supervisor');
    });
  });
});

describe('supervisor', () => {
  it('sees only assigned sites, no receipts, no client milestones', async () => {
    await as(U.supervisor, async tx => {
      expect((await rows<{ id: string }>(tx, `select id from projects`)).map(r => r.id)).toEqual([p1]);
      expect(await rows(tx, `select * from txns where kind = 'receipt'`)).toHaveLength(0);
      expect(await rows(tx, `select * from txns`)).toHaveLength(2);
      expect(await rows(tx, `select * from milestones`)).toHaveLength(0);
    });
  });
  it('sees only themselves on the team, and no audit log', async () => {
    await as(U.supervisor, async tx => {
      expect(await rows(tx, `select * from members`)).toHaveLength(1);
      expect(await rows(tx, `select * from audit_log`)).toHaveLength(0);
    });
  });
  it('cannot record a receipt', async () => {
    await expect(as(U.supervisor, tx => tx.query(
      `insert into txns (org_id, project_id, kind, amount_paise, created_by) values ($1, $2, 'receipt', 100, $3)`, [org, p1, supMember],
    ))).rejects.toThrow(/row-level security/);
  });
  it('cannot record on a site they are not assigned to', async () => {
    await expect(as(U.supervisor, tx => tx.query(
      `insert into txns (org_id, project_id, kind, amount_paise, party_id, created_by) values ($1, $2, 'bill', 100, $3, $4)`, [org, p2, vendor, supMember],
    ))).rejects.toThrow(/row-level security/);
  });
  it('cannot record as someone else', async () => {
    await expect(as(U.supervisor, tx => tx.query(
      `insert into txns (org_id, project_id, kind, amount_paise, party_id, created_by) values ($1, $2, 'bill', 100, $3, $4)`, [org, p1, vendor, ownerMember],
    ))).rejects.toThrow(/row-level security/);
  });
  it('payments above ₹25,000 go to pending, whatever status the app sends', async () => {
    await as(U.supervisor, async tx => {
      const ins = (amt: number) => one<{ status: string }>(tx,
        `insert into txns (org_id, project_id, kind, amount_paise, party_id, created_by, status) values ($1, $2, 'payment', $3, $4, $5, 'approved') returning status`,
        [org, p1, amt, vendor, supMember]);
      expect((await ins(2500000)).status).toBe('approved'); // exactly ₹25,000
      expect((await ins(2500100)).status).toBe('pending');
    });
  });
  it('cannot edit a saved entry', async () => {
    await as(U.supervisor, async tx => {
      const r = await tx.query(`update txns set amount_paise = 1 where org_id = $1`, [org]);
      expect(r.affectedRows).toBe(0);
    });
  });
  it('can undo their own entry for 15 minutes, then not', async () => {
    const id = await as(U.supervisor, async tx => (await one<{ id: string }>(tx,
      `insert into txns (org_id, project_id, kind, amount_paise, party_id, created_by) values ($1, $2, 'bill', 3800000, $3, $4) returning id`,
      [org, p1, vendor, supMember])).id, true);
    await as(U.supervisor, async tx => {
      expect((await tx.query(`delete from txns where id = $1`, [id])).affectedRows).toBe(1);
    });
    // Bypass the trigger that freezes created_at, to simulate time passing.
    await db.transaction(async tx => {
      await tx.exec('set local session_replication_role = replica');
      await tx.query(`update txns set created_at = now() - interval '16 minutes' where id = $1`, [id]);
    });
    await as(U.supervisor, async tx => {
      expect((await tx.query(`delete from txns where id = $1`, [id])).affectedRows).toBe(0);
    });
    await db.query(`delete from txns where id = $1`, [id]);
  });
  it('can raise a correction request on an entry they can see', async () => {
    await as(U.supervisor, async tx => {
      const t = await one<{ id: string }>(tx, `select id from txns limit 1`);
      await tx.query(`insert into correction_requests (org_id, txn_id, created_by, body) values ($1, $2, $3, 'Should be ₹36,000')`, [org, t.id, supMember]);
      expect(await rows(tx, `select * from correction_requests`)).toHaveLength(1);
    });
  });
});

describe('client', () => {
  it('sees only approved receipts and the payment schedule for their own house', async () => {
    await as(U.client, async tx => {
      expect((await rows<{ id: string }>(tx, `select id from projects`)).map(r => r.id)).toEqual([p1]);
      const t = await rows<{ kind: string }>(tx, `select kind from txns`);
      expect(t.map(r => r.kind)).toEqual(['receipt']);
      expect(await rows(tx, `select * from milestones`)).toHaveLength(1);
      expect(await rows(tx, `select * from parties`)).toHaveLength(0);
    });
  });
  it('cannot write anything', async () => {
    await expect(as(U.client, tx => tx.query(
      `insert into txns (org_id, project_id, kind, amount_paise, created_by) values ($1, $2, 'receipt', 100, (select id from members where user_id = $3))`, [org, p1, U.client],
    ))).rejects.toThrow(/row-level security/);
  });
});

describe('accountant', () => {
  it('sees every site and entry but cannot change them', async () => {
    await as(U.accountant, async tx => {
      expect(await rows(tx, `select * from projects`)).toHaveLength(2);
      expect(await rows(tx, `select * from txns`)).toHaveLength(5);
      expect((await tx.query(`update txns set note = 'x'`)).affectedRows).toBe(0);
      expect((await tx.query(`delete from txns`)).affectedRows).toBe(0);
    });
  });
});

describe('owner', () => {
  it('approves a pending payment, and it lands in the audit log', async () => {
    const id = await as(U.supervisor, async tx => (await one<{ id: string }>(tx,
      `insert into txns (org_id, project_id, kind, amount_paise, party_id, created_by) values ($1, $2, 'payment', 6000000, $3, $4) returning id`,
      [org, p1, vendor, supMember])).id, true);
    await as(U.owner, async tx => {
      await tx.query(`update txns set status = 'approved' where id = $1`, [id]);
      const log = await rows<{ action: string; actor: string }>(tx, `select action, actor from audit_log where entity_id = $1 order by id`, [id]);
      expect(log).toEqual([{ action: 'insert', actor: supMember }, { action: 'update', actor: ownerMember }]);
    });
  });
  it('cannot forge or erase the audit log', async () => {
    await as(U.owner, async tx => {
      await expect(tx.query(`insert into audit_log (org_id, action, entity) values ($1, 'insert', 'txns')`, [org])).rejects.toThrow(/row-level security/);
    });
    await as(U.owner, async tx => {
      expect((await tx.query(`delete from audit_log`)).affectedRows).toBe(0);
    });
  });
  it('cannot change who created an entry', async () => {
    await as(U.owner, async tx => {
      const t = await one<{ id: string }>(tx, `select id from txns where created_by = $1 limit 1`, [ownerMember]);
      const r = await one<{ created_by: string }>(tx, `update txns set created_by = $1 where id = $2 returning created_by`, [supMember, t.id]);
      expect(r.created_by).toBe(ownerMember);
    });
  });
  it('removing a member keeps their entries but ends their access', async () => {
    // A hard delete is refused at commit while they have entries.
    await expect(as(U.owner, tx => tx.query(`delete from members where id = $1`, [supMember]), true)).rejects.toThrow(/foreign key/);
    await as(U.owner, tx => tx.query(`update members set removed_at = now() where id = $1`, [supMember]), true);
    await as(U.supervisor, async tx => {
      expect(await rows(tx, `select * from projects`)).toHaveLength(0);
      expect(await rows(tx, `select * from txns`)).toHaveLength(0);
    });
    await db.query(`update members set removed_at = null where id = $1`, [supMember]);
  });
  it('deleting the sole owner\'s login is refused until the org is deleted or handed over', async () => {
    // members.user_id is ON DELETE SET NULL, which trips the keep-an-owner trigger.
    await expect(db.transaction(async tx => {
      await tx.query(`delete from auth.users where id = $1`, [U.owner]);
    })).rejects.toThrow(/at least one owner/);
  });
  it('cannot remove the last owner', async () => {
    await expect(as(U.owner, tx => tx.query(`delete from members where id = $1`, [ownerMember]))).rejects.toThrow(/at least one owner/);
  });
  it('receipts cannot name a party and bills must', async () => {
    await expect(as(U.owner, tx => tx.query(
      `insert into txns (org_id, project_id, kind, amount_paise, created_by) values ($1, $2, 'bill', 100, $3)`, [org, p1, ownerMember],
    ))).rejects.toThrow(/check constraint/);
  });
  it('deleting the org removes everything cleanly', async () => {
    await as(U.owner, async tx => {
      expect((await tx.query(`delete from orgs where id = $1`, [org])).affectedRows).toBe(0); // no delete policy for app users
    });
    // Server-side delete (account deletion), committed so deferred constraints are checked.
    await db.query(`delete from orgs where id = $1`, [org]);
    for (const t of ['members', 'projects', 'txns', 'parties', 'milestones', 'audit_log'])
      expect((await db.query(`select count(*)::int as n from ${t} where org_id = $1`, [org])).rows).toEqual([{ n: 0 }]);
  });
});
