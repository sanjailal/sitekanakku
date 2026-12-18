import { CashCard, ProjectCard, ProjectFoot, ProjectKV, TxList } from '../components/Ledger';
import { fdate, pname, ploc, todayISO } from '../lib/format';
import { nextDue, projectStats } from '../lib/ledger';
import { money } from '../lib/money';
import { txnVisible } from '../lib/permissions';
import type { Project, ProjectStatus } from '../lib/types';
import { EntrySheet } from '../sheets/EntrySheet';
import { MilestoneForm, ProjectForm } from '../sheets/Forms';
import { useApp, type Filter, type Sort } from '../state/AppContext';

const FILTERS: Filter[] = ['all', 'ongoing', 'planning', 'completed'];
const NEXT_SORT: Record<Sort, Sort> = { recent: 'name', name: 'cash', cash: 'recent' };
const SORT_LABEL: Record<Sort, string> = { recent: 'sortRecent', name: 'sortName', cash: 'sortCash' };

export function ProjectsView() {
  const { t, lang, data, visible, can, nav, setNav, openSheet } = useApp();
  let list = visible.filter(p => nav.filter === 'all' || p.status === nav.filter);
  if (nav.q) {
    const q = nav.q.toLowerCase();
    list = list.filter(p => (p.name + (p.nameTa ?? '') + p.loc + p.client).toLowerCase().includes(q));
  }
  const sorts: Record<Sort, (a: Project, b: Project) => number> = {
    recent: (a, b) => b.start.localeCompare(a.start),
    name: (a, b) => pname(a, lang).localeCompare(pname(b, lang)),
    cash: (a, b) => projectStats(b, data.txns).cash - projectStats(a, data.txns).cash,
  };
  list = [...list].sort(sorts[nav.sort]);
  return (
    <>
      {data.sample && <div className="banner">{t('storage')}</div>}
      {can('cash') && <CashCard />}
      <div className="chips">
        {FILTERS.map(f => (
          <button key={f} className="chip" aria-pressed={nav.filter === f} onClick={() => setNav({ filter: f })}>{t(f)}</button>
        ))}
        <button className="chip sort" aria-pressed="false" onClick={() => setNav({ sort: NEXT_SORT[nav.sort] })}>⇅ {t(SORT_LABEL[nav.sort])}</button>
      </div>
      <div className="list">
        {list.map(p => <ProjectCard key={p.id} p={p} />)}
        {can('team') && (
          <div className="empty">
            <button className="btn" style={{ maxWidth: 240, width: '100%' }} onClick={() => openSheet(<ProjectForm />)}>+ {t('newProject')}</button>
          </div>
        )}
      </div>
    </>
  );
}

export function ProjectView({ p }: { p: Project }) {
  const { t, lang, data, me, can, actions, setNav, openSheet } = useApp();
  const s = projectStats(p, data.txns);
  const today = todayISO();
  const txns = data.txns.filter(x => x.projectId === p.id && txnVisible(me.role, x)).sort((a, b) => b.date.localeCompare(a.date));
  const ms = [...p.milestones].sort((a, b) => a.due.localeCompare(b.due));
  return (
    <>
      <button className="back" onClick={() => setNav({ pid: null })}>‹ {t('back')}</button>
      <div className="card" style={{ marginTop: 4 }}>
        <div className="row"><div className="title" style={{ fontSize: 23 }}>{pname(p, lang)}</div><span className={`pill p-${p.status}`}>{t(p.status)}</span></div>
        <div className="meta">{ploc(p, lang)} · {p.client} · {fdate(p.start, lang)} → {fdate(p.end, lang)}</div>
        <ProjectKV p={p} s={s} nd={nextDue(p, today)} />
        <ProjectFoot p={p} s={s} />
        {can('edit') && (
          <div className="row" style={{ marginTop: 12, gap: 6, flexWrap: 'wrap' }}>
            {(['planning', 'ongoing', 'completed'] as ProjectStatus[]).map(st => (
              <button key={st} className="chip" style={{ height: 32, fontSize: 13 }} aria-pressed={p.status === st}
                onClick={() => actions.setProjectStatus(p.id, st)}>{t(st)}</button>
            ))}
          </div>
        )}
      </div>

      {me.role !== 'supervisor' && (
        <>
          <div className="sec">
            {t('milestones')}
            {can('edit') && <button className="ib" onClick={() => openSheet(<MilestoneForm projectId={p.id} />)}>+ {t('addMs')}</button>}
          </div>
          <div className="card" style={{ paddingBlock: 6 }}>
            {ms.length ? ms.map(m => {
              const late = !m.paid && m.due < today;
              return (
                <div className="ms" key={m.id}>
                  <input type="checkbox" id={`ms-${m.id}`} checked={m.paid} disabled={!can('edit')}
                    onChange={e => actions.setMilestonePaid(p.id, m.id, e.target.checked)} />
                  <label htmlFor={`ms-${m.id}`} style={{ flex: 1, minWidth: 0 }}>
                    <b style={{ display: 'block', fontWeight: 600 }}>{m.label}</b>
                    <span style={{ fontSize: 12.5, color: late ? 'var(--bad)' : 'var(--muted)' }}>{fdate(m.due, lang)}{late && ' · ' + t('overdue')}</span>
                  </label>
                  <strong className="num" style={{ fontFamily: 'var(--f-display)' }}>{money(m.amountPaise)}</strong>
                </div>
              );
            }) : <p className="meta" style={{ padding: '10px 0' }}>{t('none')}</p>}
          </div>
        </>
      )}

      <div className="sec">
        {t('entries')}
        {can('add') && <button className="ib" onClick={() => openSheet(<EntrySheet projectId={p.id} />)}>+ {t('addEntry')}</button>}
      </div>
      <TxList txns={txns} showProject={false} />
    </>
  );
}
