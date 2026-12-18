// Add an entry: money received, a bill, or a payment.
import { useState, type FormEvent } from 'react';
import { pname, todayISO } from '../lib/format';
import { parseAmount } from '../lib/money';
import type { PartyType, TxnKind } from '../lib/types';
import { AmountInput } from '../components/Inputs';
import { useApp } from '../state/AppContext';

const RATES = [0, 5, 12, 18, 28];

export function EntrySheet({ projectId, party, kind: initialKind = 'payment' }: { projectId?: string; party?: string; kind?: TxnKind }) {
  const { t, lang, data, me, can, visible, nav, actions, closeSheet, toast } = useApp();
  const [kind, setKind] = useState<TxnKind>(initialKind);
  const [pid, setPid] = useState(projectId ?? nav.pid ?? (visible.find(p => p.status === 'ongoing') ?? visible[0])?.id ?? '');
  const [partyId, setPartyId] = useState(party ?? '');
  const [amount, setAmount] = useState('');
  const [gst, setGst] = useState(initialKind === 'payment' ? 0 : 18);
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');

  const pickKind = (k: TxnKind) => { setKind(k); setGst(k === 'payment' ? 0 : 18); };
  const hint = kind === 'receipt'
    ? (lang === 'ta' ? 'வாடிக்கையாளரிடமிருந்து பெற்ற பணம்' : 'Money in from the client')
    : kind === 'bill'
      ? (lang === 'ta' ? 'ஒப்பந்ததாரர்/சப்ளையர் அனுப்பிய பில் — நிலுவை கூடும்' : 'A bill from a contractor or supplier — adds to what you owe')
      : (lang === 'ta' ? 'நீங்கள் கொடுத்த பணம் — நிலுவை குறையும்' : 'Money you paid out — reduces what you owe');

  function submit(e: FormEvent) {
    e.preventDefault();
    const amountPaise = parseAmount(amount);
    if (amountPaise <= 0) return setErr(t('needAmt'));
    if (kind !== 'receipt' && !partyId) return setErr(t('needParty'));
    actions.addTxn({ projectId: pid, kind, amountPaise, gstRate: gst, partyId: kind === 'receipt' ? null : partyId, date: date || todayISO(), note: note.trim() });
    closeSheet();
    toast(t('saved'));
  }

  return (
    <>
      <h2>{t('addEntry')}</h2>
      <div className="seg">
        {(['receipt', 'bill', 'payment'] as TxnKind[]).filter(k => k !== 'receipt' || can('receipt')).map(k => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => pickKind(k)}>{t(k)}</button>
        ))}
      </div>
      <p className="hint">{hint}</p>
      {me.role === 'supervisor' && <p className="hint">{t('limitNote')}</p>}
      <form onSubmit={submit} noValidate>
        <div className="f">
          <label htmlFor="e-p">{t('project')}</label>
          <select id="e-p" value={pid} onChange={e => setPid(e.target.value)}>
            {visible.map(p => <option key={p.id} value={p.id}>{pname(p, lang)}</option>)}
          </select>
        </div>
        {kind !== 'receipt' && (
          <div className="f">
            <label htmlFor="e-q">{t('party')}</label>
            <select id="e-q" value={partyId} onChange={e => setPartyId(e.target.value)}>
              <option value="">—</option>
              {(['contractor', 'vendor'] as PartyType[]).map(ty => (
                <optgroup key={ty} label={t(ty === 'contractor' ? 'contractors' : 'vendors')}>
                  {data.parties.filter(q => q.type === ty).map(q => <option key={q.id} value={q.id}>{q.name}</option>)}
                </optgroup>
              ))}
            </select>
          </div>
        )}
        <div className="two">
          <div className="f">
            <label htmlFor="e-a">{t('amount')}</label>
            <AmountInput id="e-a" placeholder="2,50,000" autoFocus value={amount} onValue={setAmount} />
          </div>
          <div className="f">
            <label htmlFor="e-g">{t('gstRate')}</label>
            <select id="e-g" value={gst} onChange={e => setGst(Number(e.target.value))}>
              {RATES.map(r => <option key={r} value={r}>{r}%</option>)}
            </select>
          </div>
        </div>
        <div className="two">
          <div className="f"><label htmlFor="e-d">{t('date')}</label><input id="e-d" type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
          <div className="f">
            <label htmlFor="e-n">{t('note')}</label>
            <input id="e-n" placeholder={lang === 'ta' ? 'எ.கா. சிமெண்ட் 200 மூட்டை' : 'e.g. Cement 200 bags'} value={note} onChange={e => setNote(e.target.value)} />
          </div>
        </div>
        {err && <div className="err">{err}</div>}
        <div className="btns">
          <button type="button" className="btn" onClick={closeSheet}>{t('cancel')}</button>
          <button className="btn pri" type="submit">{t('save')}</button>
        </div>
      </form>
    </>
  );
}
