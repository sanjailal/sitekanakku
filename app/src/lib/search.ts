// One search box across sites, contractors, suppliers and entries, limited to what the role can see.
import { translate, type Lang } from './i18n';
import type { AppData } from './legacy';
import { can, txnVisible } from './permissions';
import type { Member, Project } from './types';

const norm = (s: string) => s.toLowerCase().normalize('NFC');

export function search(d: AppData, me: Member, visible: Project[], lang: Lang, query: string, limit = 30) {
  const q = norm(query.trim());
  if (!q) return { projects: [], parties: [], txns: [] };
  // "2,50,000" or "250000" both find an entry of ₹2,50,000.
  const digits = /^[\d,.\s₹]+$/.test(q) ? q.replace(/[^\d]/g, '') : '';
  const has = (...fields: (string | undefined)[]) => fields.some(f => f && norm(f).includes(q));
  const ids = new Set(visible.map(p => p.id));

  const projects = visible.filter(p => has(p.name, p.nameTa, p.loc, p.locTa, p.client));
  const parties = can(me.role, 'parties') ? d.parties.filter(x => has(x.name, x.trade, x.phone)) : [];
  const txns = d.txns
    .filter(t => ids.has(t.projectId) && txnVisible(me.role, t))
    .filter(t => {
      const p = d.projects.find(x => x.id === t.projectId);
      const party = d.parties.find(x => x.id === t.partyId);
      if (digits && String(Math.round(t.amountPaise / 100)).includes(digits)) return true;
      return has(t.note, party?.name, p?.name, p?.nameTa, t.kind === 'receipt' ? p?.client : undefined, translate(lang, t.kind), translate('en', t.kind));
    })
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit);
  return { projects, parties, txns };
}
