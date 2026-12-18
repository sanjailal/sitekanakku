// Read-only and confirmation sheets: team, approvals, log, share, export, plan, reset, switch user.
import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { excelTSV, shareText } from '../lib/exports';
import { fdate, pname } from '../lib/format';
import { full } from '../lib/money';
import { roleDot } from '../components/roleDot';
import { useApp } from '../state/AppContext';


function OkButton() {
  const { t, closeSheet } = useApp();
  return <div className="btns"><button className="btn pri" onClick={closeSheet}>{t('ok')}</button></div>;
}

const Line = ({ title, sub, children }: { title: ReactNode; sub: ReactNode; children?: ReactNode }) => (
  <div className="ms">
    <div style={{ flex: 1, minWidth: 0 }}>
      <b style={{ display: 'block', fontWeight: 600 }}>{title}</b>
      <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>{sub}</span>
    </div>
    {children}
  </div>
);

export function AccountSheet() {
  const { t, lang, data, me, roleName, actions, closeSheet } = useApp();
  const sites = me.sites.map(sid => { const p = data.projects.find(x => x.id === sid); return p ? pname(p, lang) : ''; }).filter(Boolean);
  return (
    <>
      <h2>{t('account')}</h2>
      <div className="menu">
        <div className="card">
          <div className={`dot ${roleDot(me.role)}`}>{me.name.slice(0, 1)}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <b>{me.name}</b>
            <span style={{ display: 'block' }}>@{me.username} · {roleName(me.role)}{sites.length ? ' · ' + sites.join(', ') : ''}</span>
            <span style={{ display: 'block', fontSize: 12 }}>{t('rd' + me.role)}</span>
          </div>
        </div>
      </div>
      <div className="btns">
        <button className="btn" onClick={closeSheet}>{t('cancel')}</button>
        <button className="btn danger" onClick={actions.logout}>{t('logout')}</button>
      </div>
    </>
  );
}

export function RequestFixSheet({ txnId }: { txnId: string }) {
  const { t, lang, actions, closeSheet, toast } = useApp();
  const [body, setBody] = useState('');
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    actions.requestFix(txnId, body.trim());
    closeSheet();
    toast(t('reqSent'));
  }
  return (
    <>
      <h2>{t('reqFix')}</h2>
      <form onSubmit={submit} noValidate>
        <div className="f">
          <label htmlFor="r-t">{t('reqWhat')}</label>
          <input id="r-t" autoFocus value={body} onChange={e => setBody(e.target.value)}
            placeholder={lang === 'ta' ? 'எ.கா. தொகை ₹28,000 ஆக இருக்க வேண்டும்' : 'e.g. Amount should be ₹28,000'} />
        </div>
        <div className="btns">
          <button type="button" className="btn" onClick={closeSheet}>{t('cancel')}</button>
          <button className="btn pri" type="submit">{t('save')}</button>
        </div>
      </form>
    </>
  );
}

export function TeamSheet({ onAdd }: { onAdd: () => void }) {
  const { t, lang, data, me, roleName, actions, closeSheet } = useApp();
  return (
    <>
      <h2>{t('team')}</h2>
      <p className="hint">{t('teamSub')}</p>
      <div className="menu">
        {data.members.map(u => (
          <div className="card" key={u.id}>
            <div className={`dot ${roleDot(u.role)}`}>{u.name.slice(0, 1)}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <b>{u.name}</b>
              <span style={{ display: 'block' }}>
                {roleName(u.role)} · {u.sites.length ? u.sites.map(sid => { const p = data.projects.find(x => x.id === sid); return p ? pname(p, lang) : '?'; }).join(', ') : t('allSites')}
                {' · @' + u.username}{u.phone && ' · ' + u.phone}
              </span>
              <span style={{ display: 'block', fontSize: 12 }}>{t('rd' + u.role)}</span>
            </div>
            {u.role !== 'owner' && u.id !== me.id && <button className="mini" onClick={() => actions.removeMember(u.id)}>{t('remove')}</button>}
          </div>
        ))}
      </div>
      <div className="btns">
        <button className="btn" onClick={closeSheet}>{t('cancel')}</button>
        <button className="btn pri" onClick={onAdd}>+ {t('addMember')}</button>
      </div>
    </>
  );
}

export function ApprovalsSheet() {
  const { t, lang, data, uname, actions, toast } = useApp();
  const pending = data.txns.filter(x => x.status === 'pending');
  const decide = (id: string, status: 'approved' | 'rejected') => { actions.setTxnStatus(id, status); toast(t(status === 'approved' ? 'approvedLbl' : 'rejectedLbl')); };
  return (
    <>
      <h2>{t('approvals')}</h2>
      {pending.length || data.requests.length ? (
        <div className="card" style={{ paddingBlock: 4 }}>
          {pending.map(x => {
            const p = data.projects.find(y => y.id === x.projectId);
            const q = data.parties.find(y => y.id === x.partyId);
            return (
              <Line key={x.id} title={`${t(x.kind)} · ${q?.name ?? ''} · ${full(x.amountPaise)}`}
                sub={`${p ? pname(p, lang) : ''} · ${t('by')} ${uname(x.createdBy)} · ${fdate(x.date, lang)}`}>
                <button className="mini" onClick={() => decide(x.id, 'approved')}>{t('approve')}</button>
                <button className="mini" onClick={() => decide(x.id, 'rejected')}>{t('reject')}</button>
              </Line>
            );
          })}
          {data.requests.map(r => {
            const x = data.txns.find(y => y.id === r.txnId);
            return (
              <Line key={r.id} title={`✎ ${r.body}`} sub={`${x ? t(x.kind) + ' ' + full(x.amountPaise) + ' · ' : ''}${t('by')} ${uname(r.createdBy)}`}>
                <button className="mini" aria-label="Done" onClick={() => actions.resolveRequest(r.id)}>✓</button>
              </Line>
            );
          })}
        </div>
      ) : <p className="meta">{t('nothingPending')}</p>}
      <p className="note">{t('limitNote')}</p>
      <OkButton />
    </>
  );
}

export function LogSheet() {
  const { t, data, uname } = useApp();
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const rows = needle ? data.log.filter(l => (l.msg + ' ' + uname(l.by)).toLowerCase().includes(needle)) : data.log;
  return (
    <>
      <h2>{t('log')}</h2>
      <div className="search" role="search">
        <input type="search" placeholder={t('searchLog')} aria-label={t('searchLog')} value={q} onChange={e => setQ(e.target.value)} />
      </div>
      <div className="card" style={{ paddingBlock: 4 }}>
        {rows.length
          ? rows.slice(0, 60).map((l, i) => (
            <Line key={i} title={l.msg} sub={`${uname(l.by)} · ${new Date(l.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`} />
          ))
          : <p className="meta" style={{ padding: '10px 0' }}>{t('none')}</p>}
      </div>
      <OkButton />
    </>
  );
}

/** Read-only text with a Copy button (WhatsApp summary, Excel rows). */
function CopySheet({ title, hint, text, mono }: { title: string; hint?: string; text: string; mono?: boolean }) {
  const { t, closeSheet, toast } = useApp();
  const ref = useRef<HTMLTextAreaElement>(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      ref.current?.select();
      document.execCommand('copy');
    }
    toast(t('copied'));
  };
  return (
    <>
      <h2>{title}</h2>
      {hint && <p className="hint">{hint}</p>}
      <div className="f">
        <textarea ref={ref} readOnly value={text} style={mono ? { whiteSpace: 'pre', fontSize: 12 } : undefined} />
      </div>
      <div className="btns">
        <button className="btn" onClick={closeSheet}>{t('cancel')}</button>
        <button className="btn pri" onClick={copy}>{t('copy')}</button>
      </div>
    </>
  );
}

export function ShareSheet() {
  const { t, lang, data, visible } = useApp();
  return <CopySheet title={t('share')} text={shareText(data, visible, lang)} />;
}

export function ExcelSheet() {
  const { t, data, visible } = useApp();
  return <CopySheet title={t('xl')} hint={t('xlHint')} text={excelTSV(data, visible)} mono />;
}

/** Placeholder pricing copy from the demo. Billing is deferred; nothing here is enforced. */
export function PlanSheet() {
  const { t } = useApp();
  const taken = 3;
  return (
    <>
      <div className="cash" style={{ marginBottom: 14 }}>
        <div className="eyebrow">{t('plan')}</div>
        <div style={{ fontFamily: 'var(--f-display)', fontWeight: 800, fontSize: 26, margin: '4px 0 6px' }}>{t('planHead')} · #2</div>
        <div style={{ fontSize: 14, opacity: 0.9 }}>{t('planBody')}</div>
        <div style={{ display: 'flex', gap: 6, marginTop: 14 }}>
          {Array.from({ length: 6 }, (_, i) => (
            <i key={i} style={{ flex: 1, height: 8, borderRadius: 4, background: i < taken ? 'var(--marigold)' : 'var(--sunk)' }} />
          ))}
        </div>
        <div className="legend"><span>{t('seat')}</span><span className="num">{taken} / 6</span></div>
      </div>
      <div className="eyebrow" style={{ color: 'var(--muted)' }}>{t('priceHead')}</div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, margin: '4px 0 2px' }}>
        <strong className="num" style={{ fontFamily: 'var(--f-display)', fontSize: 38, fontWeight: 800 }}>₹299</strong>
        <span style={{ color: 'var(--muted)' }}>{t('perMonth')}</span>
      </div>
      <div className="meta" style={{ margin: '0 0 10px' }}>₹2,999 {t('perYear')}</div>
      <ul style={{ margin: '0 0 10px', paddingLeft: 20, display: 'grid', gap: 4 }}>
        {t('priceList').split('|').map(x => <li key={x}>{x}</li>)}
      </ul>
      <p className="note" style={{ marginBottom: 14 }}>{t('trial')}</p>
      <OkButton />
    </>
  );
}

export function ResetSheet() {
  const { t, actions, closeSheet } = useApp();
  return (
    <>
      <h2>{t('reset')}</h2>
      <p>{t('resetQ')}</p>
      <div className="btns">
        <button className="btn" onClick={closeSheet}>{t('cancel')}</button>
        <button className="btn danger" onClick={() => { actions.reset(); closeSheet(); }}>{t('yes')}</button>
      </div>
    </>
  );
}
