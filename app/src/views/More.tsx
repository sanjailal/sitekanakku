import type { ReactNode } from 'react';
import { fdate, pname, todayISO } from '../lib/format';
import { money } from '../lib/money';
import { MemberForm } from '../sheets/Forms';
import { ApprovalsSheet, ExcelSheet, LogSheet, PlanSheet, ResetSheet, ShareSheet, TeamSheet, AccountSheet } from '../sheets/MiscSheets';
import { roleDot } from '../components/roleDot';
import { useApp } from '../state/AppContext';

function Item({ dot, cls, title, sub, onClick, highlight }: { dot: ReactNode; cls: string; title: string; sub: string; onClick: () => void; highlight?: boolean }) {
  return (
    <button className="card" onClick={onClick} style={highlight ? { borderColor: 'var(--marigold)' } : undefined}>
      <div className={`dot ${cls}`}>{dot}</div>
      <div style={{ flex: 1, minWidth: 0 }}><b>{title}</b><span>{sub}</span></div>
    </button>
  );
}

/** Cycles the theme: system → dark → light → system. */
function cycleTheme() {
  const r = document.documentElement;
  const cur = r.dataset.theme;
  const next = cur === 'dark' ? 'light' : cur === 'light' ? '' : 'dark';
  if (next) r.dataset.theme = next; else r.removeAttribute('data-theme');
}

export function MoreView() {
  const { t, lang, data, me, can, visible, roleName, actions, openSheet } = useApp();
  const today = todayISO();
  const dues = visible
    .filter(p => p.status !== 'completed')
    .flatMap(p => p.milestones.filter(m => !m.paid).map(m => ({ p, m })))
    .sort((a, b) => a.m.due.localeCompare(b.m.due));
  const pendingCount = data.txns.filter(x => x.status === 'pending').length + data.requests.length;

  return (
    <>
      <div className="menu" style={{ marginTop: 4 }}>
        {can('team') && (
          <>
            <Item dot="☰" cls="d-bill" title={t('team')} sub={t('teamSub')} highlight onClick={() => openSheet(<TeamSheet onAdd={() => openSheet(<MemberForm />)} />)} />
            <Item dot={String(pendingCount)} cls={pendingCount ? 'd-payment' : 'd-receipt'} title={t('approvals')} sub={t('approvalsSub')} onClick={() => openSheet(<ApprovalsSheet />)} />
            <Item dot="⟲" cls="d-receipt" title={t('log')} sub={t('logSub')} onClick={() => openSheet(<LogSheet />)} />
            <Item dot="★" cls="d-bill" title={t('plan')} sub={t('planFounding')} onClick={() => openSheet(<PlanSheet />)} />
          </>
        )}
        <Item dot={me.name.slice(0, 1)} cls={roleDot(me.role)} title={t('account')} sub={`${me.name} · ${roleName(me.role)}`} onClick={() => openSheet(<AccountSheet />)} />
        <Item dot="அ" cls="d-bill" title={t('lang')} sub="English · தமிழ்" onClick={() => actions.setLang(lang === 'en' ? 'ta' : 'en')} />
        <Item dot="◐" cls="d-receipt" title={t('dark')} sub={t('themeSub')} onClick={cycleTheme} />
        {can('excel') && <Item dot="⊞" cls="d-receipt" title={t('xl')} sub={t('xlSub')} onClick={() => openSheet(<ExcelSheet />)} />}
        {can('cash') && <Item dot="↗" cls="d-receipt" title={t('share')} sub={t('shareSub')} onClick={() => openSheet(<ShareSheet />)} />}
        {can('team') && <Item dot="↺" cls="d-payment" title={t('reset')} sub={t('resetSub')} onClick={() => openSheet(<ResetSheet />)} />}
        <Item dot="⏻" cls="d-payment" title={t('logout')} sub={`@${me.username}`} onClick={actions.logout} />
      </div>

      {(can('client') || me.role === 'client') && (
        <>
          <div className="sec">{t('dues')}</div>
          <div className="card" style={{ paddingBlock: 6 }}>
            {dues.length ? dues.map(({ p, m }) => {
              const late = m.due < today;
              return (
                <div className="ms" key={m.id}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <b style={{ display: 'block', fontWeight: 600 }}>{pname(p, lang)}</b>
                    <span style={{ fontSize: 12.5, color: late ? 'var(--bad)' : 'var(--muted)' }}>
                      {m.label} · {fdate(m.due, lang)}{late && ' · ' + t('overdue')}
                    </span>
                  </div>
                  <strong className="num" style={{ fontFamily: 'var(--f-display)' }}>{money(m.amountPaise)}</strong>
                </div>
              );
            }) : <p className="meta">{t('none')}</p>}
          </div>
        </>
      )}
    </>
  );
}
