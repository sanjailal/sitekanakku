// The client's home: one dashboard for their house — what they paid, what is next, and the schedule.
import { useState } from 'react';
import { fdate, pname, ploc, todayISO } from '../lib/format';
import { nextDue, projectStats } from '../lib/ledger';
import { full, money } from '../lib/money';
import type { Milestone, Project } from '../lib/types';
import { useApp } from '../state/AppContext';

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

export function ClientDashboard() {
  const { t, lang, me, visible } = useApp();
  const [pid, setPid] = useState(visible[0]?.id);
  const p = visible.find(x => x.id === pid) ?? visible[0];
  const first = me.name.replace(/^(mr|mrs|ms|dr)\.?\s+/i, '').split(' ')[0];
  if (!p) return <div className="empty">{t('none')}</div>;
  return (
    <>
      <div className="greet">
        <small>{t('hello')}, {first}</small>
        <h1>{pname(p, lang)}</h1>
        <span>{ploc(p, lang)} · <span className={`pill p-${p.status}`}>{t(p.status)}</span></span>
      </div>
      {visible.length > 1 && (
        <div className="chips">
          {visible.map(x => <button key={x.id} className="chip" aria-pressed={x.id === p.id} onClick={() => setPid(x.id)}>{pname(x, lang)}</button>)}
        </div>
      )}
      <Dashboard p={p} />
    </>
  );
}

function Dashboard({ p }: { p: Project }) {
  const { t, lang, data } = useApp();
  const today = todayISO();
  const s = projectStats(p, data.txns);
  const pct = p.budgetPaise ? Math.min(100, Math.round((s.rec / p.budgetPaise) * 100)) : 0;
  const balance = Math.max(0, p.budgetPaise - s.rec);
  const nd = nextDue(p, today);
  const ms = [...p.milestones].sort((a, b) => a.due.localeCompare(b.due));
  const stagesPaid = ms.filter(m => m.paid).length;
  const span = Math.max(1, daysBetween(p.start, p.end));
  const elapsed = Math.min(100, Math.max(0, Math.round((daysBetween(p.start, today) / span) * 100)));
  const receipts = data.txns
    .filter(x => x.projectId === p.id && x.kind === 'receipt' && x.status === 'approved')
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      <section className="cash dash-hero" aria-label={t('paidSoFar')}>
        <div className="eyebrow">{t('paidSoFar')}</div>
        <div className="big num">{money(s.rec)}</div>
        <div style={{ fontSize: 14, opacity: 0.85 }}>{t('ofContract').replace('{amt}', money(p.budgetPaise))}</div>
        <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`${pct}% ${t('pctPaid')}`}>
          <i style={{ width: `${pct}%` }} />
        </div>
        <div className="legend"><span className="num">{pct}% {t('pctPaid')}</span><span className="num">{t('balanceLeft')} {money(balance)}</span></div>
      </section>

      <NextPayment nd={nd} today={today} />

      <div className="gst-grid dash-tiles">
        <div className="tile">
          <small>{t('stagesPaid')}</small>
          <strong className="num">{stagesPaid} / {ms.length}</strong>
          <div className="pips" aria-hidden>{ms.map(m => <i key={m.id} className={m.paid ? 'on' : ''} />)}</div>
        </div>
        <div className="tile">
          <small>{t('timeElapsed')}</small>
          <strong className="num">{elapsed}%</strong>
          <div className="track"><i style={{ width: `${elapsed}%` }} /></div>
        </div>
        <div className="tile">
          <small>{t('start')}</small>
          <strong className="tile-date">{fdate(p.start, lang)}</strong>
        </div>
        <div className="tile">
          <small>{t('handover')}</small>
          <strong className="tile-date">{fdate(p.end, lang)}</strong>
        </div>
      </div>

      <div className="sec">{t('paymentSchedule')}</div>
      <div className="card" style={{ paddingBlock: 6 }}>
        {ms.length ? <ol className="tl">{ms.map(m => <Stage key={m.id} m={m} today={today} />)}</ol> : <p className="meta">{t('none')}</p>}
      </div>

      <div className="sec">{t('paymentHistory')}</div>
      <div className="card" style={{ paddingBlock: 4 }}>
        {receipts.length ? receipts.map(x => (
          <div className="tx" key={x.id}>
            <div className="dot d-receipt" aria-hidden>↓</div>
            <div className="mid"><b>{x.note || t('receipt')}</b><span>{fdate(x.date, lang)}</span></div>
            <div className="amt num pos">+{full(x.amountPaise)}</div>
          </div>
        )) : <p className="meta" style={{ padding: '12px 0' }}>{t('none')}</p>}
      </div>
    </>
  );
}

function dueText(t: (k: string) => string, days: number) {
  if (days < 0) return { cls: 'bad', icon: '⚠', text: t('daysOverdue').replace('{n}', String(-days)) };
  if (days === 0) return { cls: 'warn', icon: '⏰', text: t('dueToday') };
  return { cls: days <= 21 ? 'warn' : 'calm', icon: '⏰', text: t('dueInDays').replace('{n}', String(days)) };
}

function NextPayment({ nd, today }: { nd: ReturnType<typeof nextDue>; today: string }) {
  const { t, lang } = useApp();
  if (!nd) return <div className="card next-pay"><div className="status good">✓ {t('allPaid')}</div></div>;
  const d = dueText(t, daysBetween(today, nd.due));
  return (
    <div className="card next-pay">
      <div className="row">
        <small>{t('nextDue')}</small>
        <span className={`status ${d.cls}`}>{d.icon} {d.text}</span>
      </div>
      <strong className="num">{full(nd.amountPaise)}</strong>
      <span>{nd.label} · {fdate(nd.due, lang)}</span>
    </div>
  );
}

function Stage({ m, today }: { m: Milestone; today: string }) {
  const { t, lang } = useApp();
  const state = m.paid ? { cls: 'good', icon: '✓', text: t('paid') } : m.due < today ? { cls: 'bad', icon: '⚠', text: t('overdue') } : { cls: 'calm', icon: '', text: t('upcoming') };
  return (
    <li className={`tl-item ${state.cls}`}>
      <span className="tl-dot" aria-hidden>{state.icon}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <b>{m.label}</b>
        <span>{fdate(m.due, lang)} · <span className={`status ${state.cls}`}>{state.text}</span></span>
      </div>
      <strong className="num">{money(m.amountPaise)}</strong>
    </li>
  );
}
