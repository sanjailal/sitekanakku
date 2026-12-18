// Plain-text exports: the WhatsApp site summary and the tab-separated sheet for Excel.
import { fdate, pname, todayISO } from './format';
import { I18N, translate, type Lang } from './i18n';
import { nextDue, partyStats, projectStats, totals } from './ledger';
import { gstPaise, full } from './money';
import type { AppData } from './legacy';
import type { Project } from './types';

export function shareText(d: AppData, visible: Project[], lang: Lang, today = todayISO()): string {
  const tr = (k: string) => translate(lang, k);
  const T = totals(visible, d.parties, d.txns, d.projects);
  const L: string[] = [];
  L.push((lang === 'ta' ? 'தள சுருக்கம் · ' : 'Site summary · ') + fdate(today, lang));
  L.push(`${tr('cashOnHand')}: ${full(T.cash)} | ${tr('owed')}: ${full(T.owed)} | ${tr('free')}: ${full(T.free)}`);
  for (const p of visible.filter(p => p.status !== 'completed')) {
    const s = projectStats(p, d.txns);
    const nd = nextDue(p, today);
    L.push('');
    L.push('▪ ' + pname(p, lang) + ' (' + tr(p.status) + ')');
    L.push(`  ${tr('received')} ${full(s.rec)} · ${tr('spent')} ${full(s.pay)} · ${tr('inHand')} ${full(s.cash)}`);
    if (nd) L.push(`  ${tr('dueSoon')}: ${full(nd.amountPaise)} – ${nd.label} (${fdate(nd.due, lang)})`);
  }
  const ids = new Set(visible.map(p => p.id));
  const dueList = d.parties.map(q => ({ q, s: partyStats(q, d.txns, ids) })).filter(x => x.s.due > 0);
  if (dueList.length) {
    L.push('');
    L.push(tr('owed') + ':');
    for (const x of dueList) L.push(`  ${x.q.name}: ${full(x.s.due)}`);
  }
  return L.join('\n');
}

/** Tab-separated rows (always English headers) that paste cleanly into Excel or Google Sheets. */
export function excelTSV(d: AppData, visible: Project[]): string {
  const H = ['Date', 'Project', 'Type', 'Party', 'Amount incl GST', 'GST %', 'GST amount', 'Note'];
  const ids = new Set(visible.map(p => p.id));
  const rows = d.txns
    .filter(t => t.status === 'approved' && ids.has(t.projectId))
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(t => {
      const p = d.projects.find(x => x.id === t.projectId);
      const q = d.parties.find(x => x.id === t.partyId);
      return [t.date, p?.name ?? '', I18N.en[t.kind], q ? q.name : (p?.client ?? ''), t.amountPaise / 100, t.gstRate,
        Math.round(gstPaise(t.amountPaise, t.gstRate) / 100), t.note]
        .map(v => String(v).replace(/[\t\n]/g, ' ')).join('\t');
    });
  return [H.join('\t'), ...rows].join('\n');
}
