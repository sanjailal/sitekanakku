import { mlabel } from '../lib/format';
import { gstSummary } from '../lib/ledger';
import { full, money } from '../lib/money';
import { useApp } from '../state/AppContext';

export function GstView() {
  const { t, lang, data, visible } = useApp();
  const ids = new Set(visible.map(p => p.id));
  const { out, inp, months } = gstSummary(data.txns.filter(x => ids.has(x.projectId)));
  return (
    <>
      <div className="gst-grid" style={{ marginTop: 4 }}>
        <div className="tile"><small>{t('outputGst')}</small><strong className="num">{money(out)}</strong></div>
        <div className="tile"><small>{t('inputGst')}</small><strong className="num">{money(inp)}</strong></div>
        <div className="tile wide"><small>{t('netGst')}</small><strong className="num">{money(out - inp)}</strong></div>
      </div>
      <div className="sec">{t('month')}</div>
      <div className="card scroll" style={{ padding: '6px 10px' }}>
        <table className="tbl num">
          <thead><tr><th>{t('month')}</th><th>{t('outputGst')}</th><th>{t('inputGst')}</th><th>{t('netGst')}</th></tr></thead>
          <tbody>
            {months.map(r => {
              const n = r.out - r.inp;
              return (
                <tr key={r.month}>
                  <td>{mlabel(r.month + '-01', lang)}</td><td>{full(r.out)}</td><td>{full(r.inp)}</td>
                  <td className={n > 0 ? 'neg' : 'pos'}>{full(n)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="note">{t('gstNote')}</p>
    </>
  );
}
