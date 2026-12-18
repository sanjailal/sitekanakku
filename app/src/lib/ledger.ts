// Derived ledger numbers, ported from pstats/qstats/totals/nextDue in the reference HTML.
// Only approved entries count; pending and rejected ones are ignored.
import { gstPaise } from './money';
import type { Party, Project, Txn } from './types';

export const counts = (t: Txn) => t.status === 'approved';

export interface ProjectStats { rec: number; pay: number; bill: number; cash: number; committed: number }

export function projectStats(p: Project, txns: Txn[]): ProjectStats {
  let rec = 0, pay = 0, bill = 0;
  for (const t of txns) {
    if (t.projectId !== p.id || !counts(t)) continue;
    if (t.kind === 'receipt') rec += t.amountPaise;
    else if (t.kind === 'payment') pay += t.amountPaise;
    else bill += t.amountPaise;
  }
  return { rec, pay, bill, cash: rec - pay, committed: Math.max(bill, pay) };
}

export interface PartyStats { billed: number; paid: number; due: number }

/** visibleProjectIds limits the sum to sites the viewer can see. */
export function partyStats(q: Party, txns: Txn[], visibleProjectIds: Set<string>): PartyStats {
  let billed = 0, paid = 0;
  for (const t of txns) {
    if (t.partyId !== q.id || !counts(t) || !visibleProjectIds.has(t.projectId)) continue;
    if (t.kind === 'bill') billed += t.amountPaise;
    else if (t.kind === 'payment') paid += t.amountPaise;
  }
  return { billed, paid, due: billed - paid };
}

export interface Totals { cash: number; owed: number; free: number; active: number }

export function totals(visible: Project[], parties: Party[], txns: Txn[], allProjects: Project[]): Totals {
  const ids = new Set(visible.map(p => p.id));
  let cash = 0;
  for (const p of visible) cash += projectStats(p, txns).cash;
  let owed = 0;
  for (const q of parties) {
    const s = partyStats(q, txns, ids);
    if (s.due > 0) owed += s.due;
  }
  return { cash, owed, free: cash - owed, active: allProjects.filter(p => p.status === 'ongoing').length };
}

export function nextDue(p: Project, todayISO: string) {
  const m = p.milestones.filter(x => !x.paid).sort((a, b) => a.due.localeCompare(b.due))[0];
  if (!m) return null;
  const days = Math.round((new Date(m.due).getTime() - new Date(todayISO).getTime()) / 864e5);
  return { ...m, days };
}

export interface GstMonth { month: string; out: number; inp: number } // month = YYYY-MM

/** GST collected on receipts vs. GST credit on bills, by month (newest first). */
export function gstSummary(txns: Txn[]) {
  const by = new Map<string, GstMonth>();
  let out = 0, inp = 0;
  for (const t of txns) {
    const g = gstPaise(t.amountPaise, t.gstRate);
    if (!g || !counts(t)) continue;
    const k = t.date.slice(0, 7);
    const r = by.get(k) ?? { month: k, out: 0, inp: 0 };
    if (t.kind === 'receipt') { r.out += g; out += g; }
    else if (t.kind === 'bill') { r.inp += g; inp += g; }
    by.set(k, r);
  }
  return { out, inp, months: [...by.values()].sort((a, b) => b.month.localeCompare(a.month)) };
}
