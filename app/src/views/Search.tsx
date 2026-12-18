// Results for the header search box.
import { TxRow } from '../components/Ledger';
import { pname, ploc } from '../lib/format';
import { search } from '../lib/search';
import { useApp } from '../state/AppContext';

export function SearchView() {
  const { t, lang, data, me, visible, nav, setNav } = useApp();
  const r = search(data, me, visible, lang, nav.q);
  const go = (patch: Parameters<typeof setNav>[0]) => { setNav({ q: '', ...patch }); window.scrollTo(0, 0); };
  const none = !r.projects.length && !r.parties.length && !r.txns.length;
  if (none) return <div className="empty" style={{ marginTop: 4 }}>{t('noResults')} “{nav.q.trim()}”</div>;
  return (
    <>
      {r.projects.length > 0 && (
        <>
          <div className="sec" style={{ marginTop: 4 }}>{t('projects')} <span className="count">{r.projects.length}</span></div>
          <div className="card" style={{ paddingBlock: 4 }}>
            {r.projects.map(p => (
              <button key={p.id} className="hit" onClick={() => go({ tab: 'projects', pid: p.id, qid: null })}>
                <b>{pname(p, lang)}</b><span>{ploc(p, lang)} · {p.client} · {t(p.status)}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {r.parties.length > 0 && (
        <>
          <div className="sec">{t('contractors')} / {t('vendors')} <span className="count">{r.parties.length}</span></div>
          <div className="card" style={{ paddingBlock: 4 }}>
            {r.parties.map(q => (
              <button key={q.id} className="hit" onClick={() => go({ tab: q.type === 'vendor' ? 'vendors' : 'contractors', qid: q.id, pid: null })}>
                <b>{q.name}</b><span>{t(q.type === 'vendor' ? 'vendors' : 'contractors')} · {q.trade}{q.phone && ' · ' + q.phone}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {r.txns.length > 0 && (
        <>
          <div className="sec">{t('entries')} <span className="count">{r.txns.length}</span></div>
          <div className="card" style={{ paddingBlock: 4 }}>
            {r.txns.map(x => <TxRow key={x.id} tx={x} showProject />)}
          </div>
        </>
      )}
    </>
  );
}
