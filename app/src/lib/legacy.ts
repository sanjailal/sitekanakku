// Reads data in the shape the single-file demo saved to localStorage ('sitekanakku-v2')
// and converts it to the app's domain types. Used for the demo seed and for importing
// data from phones that already used the demo.
import { toPaise } from './money';
import type { CorrectionRequest, LogEntry, Member, Party, Project, ProjectStatus, Role, Txn, TxnKind } from './types';

export const LEGACY_STORAGE_KEY = 'sitekanakku-v2';

export interface LegacyMilestone { id: string; label: string; amt: number; due: string; paid: boolean }
export interface LegacyProject {
  id: string; name: string; nameTa?: string; loc: string; locTa?: string; client: string;
  budget: number; status: string; start: string; end: string; ms?: LegacyMilestone[];
}
export interface LegacyParty { id: string; type: string; name: string; trade: string; phone: string }
export interface LegacyTxn {
  id: string; date: string; p: string; kind: string; amt: number; gst: number;
  party: string; note: string; by?: string; at?: number; status?: string;
}
export interface LegacyUser { id: string; name: string; role: string; phone: string; sites?: string[] }
export interface LegacyRequest { id: string; tx: string; by: string; text: string; at: string }
export interface LegacyLog { at: string; by: string; msg: string }
export interface LegacyData {
  projects: LegacyProject[]; parties: LegacyParty[]; txns: LegacyTxn[];
  users?: LegacyUser[]; requests?: LegacyRequest[]; log?: LegacyLog[]; sample?: boolean;
}

/** Login names for the demo team; anyone else gets one made from their name. */
const DEMO_USERNAMES: Record<string, string> = { u1: 'owner', u2: 'murugan', u3: 'priya', u4: 'selvi' };

export const usernameFrom = (name: string) =>
  name.toLowerCase().replace(/\(.*?\)/g, '').replace(/^(mr|mrs|ms|dr)\.?\s+/, '').replace(/[^a-z0-9]+/g, '').slice(0, 20) || 'user';

export interface AppData {
  projects: Project[];
  parties: Party[];
  txns: Txn[];
  members: Member[];
  requests: CorrectionRequest[];
  log: LogEntry[];
  /** True while the data is still the untouched demo set. */
  sample: boolean;
}

export function fromLegacy(d: LegacyData): AppData {
  return {
    projects: d.projects.map(p => ({
      id: p.id, name: p.name, nameTa: p.nameTa, loc: p.loc, locTa: p.locTa, client: p.client,
      budgetPaise: toPaise(p.budget), status: p.status as ProjectStatus, start: p.start, end: p.end,
      milestones: (p.ms ?? []).map(m => ({ id: m.id, label: m.label, amountPaise: toPaise(m.amt), due: m.due, paid: m.paid })),
    })),
    parties: d.parties.map(q => ({ id: q.id, type: q.type === 'vendor' ? 'vendor' : 'contractor', name: q.name, trade: q.trade, phone: q.phone })),
    txns: d.txns.map(t => ({
      id: t.id, projectId: t.p, date: t.date, kind: t.kind as TxnKind, amountPaise: toPaise(t.amt), gstRate: t.gst,
      partyId: t.party || null, note: t.note, createdBy: t.by ?? 'u1',
      createdAt: t.at ? new Date(t.at).toISOString() : undefined,
      // The demo used "no status" to mean the entry counts.
      status: t.status === 'pending' ? 'pending' : t.status === 'rejected' ? 'rejected' : 'approved',
    })),
    members: (d.users ?? []).map(u => ({
      // The demo called its owner "You", which reads oddly once people log in.
      id: u.id, name: u.id === 'u1' && u.name === 'You' ? 'Owner' : u.name, role: u.role as Role, phone: u.phone, sites: u.sites ?? [],
      username: DEMO_USERNAMES[u.id] ?? usernameFrom(u.name),
    })),
    requests: (d.requests ?? []).map(r => ({ id: r.id, txnId: r.tx, createdBy: r.by, body: r.text, createdAt: r.at })),
    log: (d.log ?? []).map(l => ({ at: l.at, by: l.by, msg: l.msg })),
    sample: !!d.sample,
  };
}
