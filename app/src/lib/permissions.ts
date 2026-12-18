// UI-side role capabilities, ported from PERM in the reference HTML.
// These only decide what to show. The real enforcement is RLS in supabase/migrations.
import type { Member, Project, Role, Txn } from './types';

export type Capability =
  | 'cash' | 'gst' | 'client' | 'add' | 'receipt' | 'edit' | 'team' | 'all' | 'parties' | 'excel';

const PERM: Record<Role, Partial<Record<Capability, true>>> = {
  owner: { cash: true, gst: true, client: true, add: true, receipt: true, edit: true, team: true, all: true, parties: true, excel: true },
  supervisor: { add: true, parties: true },
  accountant: { cash: true, gst: true, client: true, all: true, parties: true, excel: true },
  client: {},
};

/** Supervisor payments above this need owner approval. Keep in sync with the DB trigger. */
export const APPROVAL_LIMIT_PAISE = 25_000_00;
export const UNDO_WINDOW_MS = 15 * 60_000;

export const can = (role: Role, cap: Capability) => !!PERM[role][cap];

export const visibleProjects = (me: Member, projects: Project[]) =>
  can(me.role, 'all') ? projects : projects.filter(p => me.sites.includes(p.id));

export function txnVisible(role: Role, t: Txn): boolean {
  if (t.status === 'rejected') return false;
  if (role === 'client') return t.kind === 'receipt' && t.status === 'approved';
  if (role === 'supervisor') return t.kind !== 'receipt';
  return true;
}

export const needsApproval = (role: Role, kind: Txn['kind'], amountPaise: number) =>
  role === 'supervisor' && kind === 'payment' && amountPaise > APPROVAL_LIMIT_PAISE;
