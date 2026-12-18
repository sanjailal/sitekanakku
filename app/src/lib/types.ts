// Domain types. Mirrors supabase/migrations; amounts are integer paise (₹1 = 100).

export type Role = 'owner' | 'supervisor' | 'accountant' | 'client';
export type ProjectStatus = 'planning' | 'ongoing' | 'completed';
export type PartyType = 'contractor' | 'vendor';
export type TxnKind = 'receipt' | 'bill' | 'payment';
export type TxnStatus = 'approved' | 'pending' | 'rejected';

export interface Milestone {
  id: string;
  label: string;
  amountPaise: number;
  due: string; // YYYY-MM-DD
  paid: boolean;
}

export interface Project {
  id: string;
  name: string;
  nameTa?: string;
  loc: string;
  locTa?: string;
  client: string;
  budgetPaise: number;
  status: ProjectStatus;
  start: string;
  end: string;
  milestones: Milestone[];
}

export interface Party {
  id: string;
  type: PartyType;
  name: string;
  trade: string;
  phone: string;
}

export interface Txn {
  id: string;
  projectId: string;
  date: string;
  kind: TxnKind;
  amountPaise: number; // incl. GST
  gstRate: number; // 0 | 5 | 12 | 18 | 28
  partyId: string | null; // null for receipts
  note: string;
  createdBy: string;
  createdAt?: string; // server timestamp (ISO); drives the 15-minute undo window
  status: TxnStatus;
}

export interface Member {
  id: string;
  name: string;
  role: Role;
  phone: string;
  sites: string[]; // project ids; only used for supervisor and client
  /** Demo login name, unique per org (lowercase). Replaced by phone OTP once Supabase auth is wired up. */
  username: string;
}

export interface CorrectionRequest {
  id: string;
  txnId: string;
  createdBy: string;
  body: string;
  createdAt: string;
}

export interface LogEntry {
  at: string; // ISO
  by: string; // member id
  msg: string;
}
