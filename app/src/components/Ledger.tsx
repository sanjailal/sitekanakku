// Shared ledger pieces: project cards, cash card, entry rows.
import { fdate, pname, ploc, todayISO } from '../lib/format';
import { nextDue, projectStats, totals, type ProjectStats } from '../lib/ledger';
import { full, gstPaise, money } from '../lib/money';
import { UNDO_WINDOW_MS } from '../lib/permissions';
import type { Project, Txn } from '../lib/types';
import { RequestFixSheet } from '../sheets/MiscSheets';
import { useApp } from '../state/AppContext';

type Due = ReturnType<typeof nextDue>;

export function CashCard() {
  const { t, data, visible } = useApp();
  const T = totals(visible, data.parties, data.txns, data.projects);
  const owedPct = Math.min(100, Math.max(0, (T.owed / Math.max(T.cash, 1)) * 100));
  return (
    <section className="cash">
      <div className="eyebrow">{t('cashOnHand')} · {visible.filter(p => p.status !== 'completed').length} {t('sites')}</div>
      <div style={{ fontSize: 13, opacity: 0.8 }}>{t('cashSub')}</div>
      <div className="big num">{money(T.cash)}</div>
      <div className="split">
        <div><small>{t('owed')}</small><strong className="num">{money(T.owed)}</strong></div>
        <div className="free"><small>{t('free')}</small><strong className="num">{money(T.free)}</strong></div>
      </div>
      <div className="bar">
        <i style={{ width: `${owedPct}%`, background: 'rgba(255,255,255,.55)' }} />
        <i style={{ flex: 1, background: 'var(--marigold)' }} />
      </div>
      <div className="legend"><span>{Math.round(owedPct)}% {t('owed').toLowerCase()}</span><span>{full(T.cash)}</span></div>
    </section>
  );
}

export function ProjectKV({ p, s, nd }: { p: Project; s: ProjectStats; nd: Due }) {
  const { t, can, me } = useApp();
  const kv = (items: [string, string, string?][]) => (
    <div className="kv">
      {items.map(([label, value, cls]) => (
        <div key={label}><small>{label}</small><strong className={'num ' + (cls ?? '')}>{value}</strong></div>
      ))}
    </div>
  );
  if (can('client'))
    return kv([[t('received'), money(s.rec)], [t('spent'), money(s.pay)],
      [t('inHand'), (s.cash >= 0 ? '+' : '') + money(s.cash), s.cash >= 0 ? 'pos' : 'neg']]);
  if (me.role === 'client')
    return kv([[t('paidByYou'), money(s.rec)], [t('contract'), money(p.budgetPaise)], [t('nextDue'), nd ? money(nd.amountPaise) : '—']]);
  return kv([[t('spent'), money(s.pay)], [t('billsBooked'), money(s.bill)], [t('due'), money(Math.max(0, s.bill - s.pay))]]);
}

export function ProjectFoot({ p, s }: { p: Project; s: ProjectStats }) {
  const { t, me } = useApp();
  if (me.role === 'client') {
    const c = p.budgetPaise ? Math.round((s.rec / p.budgetPaise) * 100) : 0;
    return (
      <>
        <div className="track"><i style={{ width: `${Math.min(c, 100)}%` }} /></div>
        <div className="foot"><span>{money(s.rec)} / {money(p.budgetPaise)}</span><span className="num">{c}%</span></div>
      </>
    );
  }
  const pct = p.budgetPaise ? Math.round((s.pay / p.budgetPaise) * 100) : 0;
  return (
    <>
      <div className="track"><i className={pct > 100 ? 'over' : ''} style={{ width: `${Math.min(pct, 100)}%` }} /></div>
      <div className="foot"><span>{money(s.pay)} / {money(p.budgetPaise)} {t('ofBudget')}</span><span className="num">{pct}%</span></div>
    </>
  );
}

export function ProjectCard({ p }: { p: Project }) {
  const { t, lang, data, me, setNav } = useApp();
  const s = projectStats(p, data.txns);
  const nd = nextDue(p, todayISO());
  const showAlert = nd && p.status !== 'completed' && nd.days <= 21 && me.role !== 'supervisor';
  return (
    <button className="card" onClick={() => { setNav({ pid: p.id }); window.scrollTo(0, 0); }}>
      <div className="row"><div className="title">{pname(p, lang)}</div><span className={`pill p-${p.status}`}>{t(p.status)}</span></div>
      <div className="meta">{ploc(p, lang)} · {p.client}</div>
      <ProjectKV p={p} s={s} nd={nd} />
      <ProjectFoot p={p} s={s} />
      {showAlert && (
        <div className="alert">
          {t('dueSoon')}: {money(nd.amountPaise)} · {nd.label} · {nd.days < 0 ? `${Math.abs(nd.days)}d ${t('overdue')}` : `${t('dueOn')} ${fdate(nd.due, lang)}`}
        </div>
      )}
    </button>
  );
}

function TxActions({ tx }: { tx: Txn }) {
  const { t, can, me, actions, toast, openSheet } = useApp();
  if (can('edit'))
    return <button className="del" aria-label="Delete" onClick={() => { actions.deleteTxn(tx.id); toast(t('deleted')); }}>×</button>;
  if (me.role === 'supervisor') {
    const recent = tx.createdBy === me.id && tx.createdAt && Date.now() - Date.parse(tx.createdAt) < UNDO_WINDOW_MS;
    if (recent)
      return <button className="del" title={t('undo')} aria-label={t('undo')} onClick={() => { actions.undoTxn(tx.id); toast(t('deleted')); }}>↶</button>;
    return <button className="del" title={t('reqFix')} aria-label={t('reqFix')} onClick={() => openSheet(<RequestFixSheet txnId={tx.id} />)}>✎</button>;
  }
  return null;
}

export function TxRow({ tx, showProject }: { tx: Txn; showProject: boolean }) {
  const { t, lang, data, can, uname, actions, toast } = useApp();
  const q = data.parties.find(x => x.id === tx.partyId);
  const p = data.projects.find(x => x.id === tx.projectId);
  const sym = { receipt: '↓', payment: '↑', bill: '₹' }[tx.kind];
  const who = tx.kind === 'receipt' ? (p?.client ?? '') : (q?.name ?? '');
  const sub = [fdate(tx.date, lang), showProject && p ? pname(p, lang) : '', tx.note, tx.createdBy ? t('by') + ' ' + uname(tx.createdBy) : '']
    .filter(Boolean).join(' · ');
  const g = gstPaise(tx.amountPaise, tx.gstRate);
  const decide = (status: 'approved' | 'rejected') => { actions.setTxnStatus(tx.id, status); toast(t(status === 'approved' ? 'approvedLbl' : 'rejectedLbl')); };
  return (
    <>
      <div className="tx">
        <div className={`dot d-${tx.kind}`}>{sym}</div>
        <div className="mid"><b>{t(tx.kind)} · {who}</b><span>{sub}</span></div>
        <div className={'amt num ' + (tx.kind === 'receipt' ? 'pos' : tx.kind === 'payment' ? 'neg' : '')}>
          {tx.kind === 'receipt' ? '+' : tx.kind === 'payment' ? '−' : ''}{full(tx.amountPaise)}
          {g > 0 && <small>GST {tx.gstRate}% · {full(g)}</small>}
        </div>
        <TxActions tx={tx} />
      </div>
      {tx.status === 'pending' && (
        <div className="pend">
          ⏳ {t('pending')}
          {can('edit') && (
            <>
              {' '}<button className="mini" onClick={() => decide('approved')}>{t('approve')}</button>
              <button className="mini" onClick={() => decide('rejected')}>{t('reject')}</button>
            </>
          )}
        </div>
      )}
    </>
  );
}

export function TxList({ txns, showProject }: { txns: Txn[]; showProject: boolean }) {
  const { t } = useApp();
  return (
    <div className="card" style={{ paddingBlock: 4 }}>
      {txns.length
        ? txns.map(x => <TxRow key={x.id} tx={x} showProject={showProject} />)
        : <p className="meta" style={{ padding: '12px 0' }}>{t('noEntries')}</p>}
    </div>
  );
}
