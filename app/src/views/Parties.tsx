import { TxList } from '../components/Ledger';
import { partyStats } from '../lib/ledger';
import { money } from '../lib/money';
import { txnVisible } from '../lib/permissions';
import type { Party, PartyType } from '../lib/types';
import { EntrySheet } from '../sheets/EntrySheet';
import { PartyForm } from '../sheets/Forms';
import { useApp } from '../state/AppContext';

export function PartiesView({ type }: { type: PartyType }) {
  const { t, data, visible, nav, setNav, openSheet } = useApp();
  const ids = new Set(visible.map(p => p.id));
  let list = data.parties.filter(q => q.type === type);
  if (nav.q) {
    const q = nav.q.toLowerCase();
    list = list.filter(x => (x.name + x.trade).toLowerCase().includes(q));
  }
  const rows = list.map(q => ({ q, s: partyStats(q, data.txns, ids) }));
  const tb = rows.reduce((a, r) => a + r.s.billed, 0);
  const tp = rows.reduce((a, r) => a + r.s.paid, 0);
  return (
    <>
      <div className="gst-grid" style={{ marginTop: 4 }}>
        <div className="tile"><small>{t('billed')}</small><strong className="num">{money(tb)}</strong></div>
        <div className="tile"><small>{t('paid')}</small><strong className="num">{money(tp)}</strong></div>
        <div className="tile wide"><small>{t('due')}</small><strong className="num">{money(tb - tp)}</strong></div>
      </div>
      <div className="sec">
        {t(type === 'contractor' ? 'contractors' : 'vendors')}
        <button className="ib" onClick={() => openSheet(<PartyForm type={type} />)}>+ {t(type === 'contractor' ? 'addContractor' : 'addVendor')}</button>
      </div>
      <div className="list">
        {rows.length ? rows.map(({ q, s }) => {
          const pct = s.billed ? Math.round((s.paid / s.billed) * 100) : 0;
          return (
            <button className="card" key={q.id} onClick={() => { setNav({ qid: q.id }); window.scrollTo(0, 0); }}>
              <div className="row">
                <div className="title" style={{ fontSize: 17 }}>{q.name}</div>
                <span className={`pill ${s.due > 0 ? 'p-ongoing' : 'p-completed'}`}>
                  {s.due > 0 ? `${t('due')} ${money(s.due)}` : s.due < 0 ? `${t('advance')} ${money(-s.due)}` : `✓ ${t('paid')}`}
                </span>
              </div>
              <div className="meta">{q.trade} · {q.phone}</div>
              <div className="track"><i style={{ width: `${Math.min(pct, 100)}%` }} /></div>
              <div className="foot"><span>{t('paid')} {money(s.paid)} / {money(s.billed)}</span><span>{pct}%</span></div>
            </button>
          );
        }) : <div className="empty">{t('none')}</div>}
      </div>
    </>
  );
}

export function PartyView({ q }: { q: Party }) {
  const { t, data, me, visible, can, setNav, openSheet } = useApp();
  const ids = new Set(visible.map(p => p.id));
  const s = partyStats(q, data.txns, ids);
  const txns = data.txns
    .filter(x => x.partyId === q.id && txnVisible(me.role, x) && ids.has(x.projectId))
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <button className="back" onClick={() => setNav({ qid: null })}>‹ {t('back')}</button>
      <div className="card" style={{ marginTop: 4 }}>
        <div className="title" style={{ fontSize: 22 }}>{q.name}</div>
        <div className="meta">{q.trade} · <span style={{ userSelect: 'all' }}>{q.phone}</span></div>
        <div className="kv">
          <div><small>{t('billed')}</small><strong className="num">{money(s.billed)}</strong></div>
          <div><small>{t('paid')}</small><strong className="num">{money(s.paid)}</strong></div>
          <div><small>{t('due')}</small><strong className={'num ' + (s.due > 0 ? 'neg' : 'pos')}>{money(s.due)}</strong></div>
        </div>
      </div>
      <div className="sec">
        {t('entries')}
        {can('add') && <button className="ib" onClick={() => openSheet(<EntrySheet party={q.id} />)}>+ {t('addEntry')}</button>}
      </div>
      <TxList txns={txns} showProject />
    </>
  );
}
