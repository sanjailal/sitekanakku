// App frame: header, role banner, bottom nav, add button, sheet host and toast.
import { useEffect, type ReactNode } from 'react';
import { useApp } from '../state/AppContext';
import { useTabs } from '../state/useTabs';
import { Icon } from './Icons';
import { EntrySheet } from '../sheets/EntrySheet';
import { AccountSheet } from '../sheets/MiscSheets';

export function Header() {
  const { t, me, roleName, lang, actions, nav, setNav, openSheet } = useApp();
  return (
    <>
      <header>
        <div className="logo">
          <div className="mark"><Icon.mark /></div>
          <b>Site<span>Kanakku</span></b>
        </div>
        <button className="ib rolechip" onClick={() => openSheet(<AccountSheet />)} aria-label={`${t('account')}: ${me.name}, ${roleName(me.role)}`}>
          <Icon.user />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{me.name.replace(/^(mr|mrs|ms|dr)\.?\s+/i, '').split(' ')[0]}</span>
        </button>
        <button className="ib" onClick={() => actions.setLang(lang === 'en' ? 'ta' : 'en')} aria-label={t('lang')}>
          <Icon.globe />{lang === 'en' ? 'EN' : 'த'}
        </button>
        <button className="ib" onClick={() => setNav({ searching: !nav.searching, q: nav.searching ? '' : nav.q })} aria-label="Search">
          <Icon.search />
        </button>
      </header>
      {nav.searching && (
        <div className="search">
          <input type="search" autoFocus placeholder={t('search')} value={nav.q} onChange={e => setNav({ q: e.target.value })} />
        </div>
      )}
    </>
  );
}

export function RoleBar() {
  const { me, roleName, t } = useApp();
  if (me.role === 'owner') return null;
  return <div className="banner rolebar"><b>{me.name}</b> · {roleName(me.role)}. {t('rd' + me.role)}</div>;
}

export function BottomNav() {
  const { t, nav, setNav } = useApp();
  const tabs = useTabs();
  return (
    <nav>
      <div className="in" style={{ gridTemplateColumns: `repeat(${tabs.length},1fr)` }}>
        {tabs.map(([k, ic]) => {
          const I = Icon[ic];
          return (
            <button key={k} aria-current={nav.tab === k ? 'page' : undefined}
              onClick={() => { setNav({ tab: k, pid: null, qid: null }); window.scrollTo(0, 0); }}>
              <I /><span>{t(k)}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export function Fab() {
  const { t, can, nav, openSheet } = useApp();
  if (!can('add')) return null;
  const party = nav.qid && nav.tab !== 'projects' ? nav.qid : undefined;
  return (
    <button className="fab" aria-label={t('addEntry')} onClick={() => openSheet(<EntrySheet party={party} />)}>
      <Icon.plus />
    </button>
  );
}

export function SheetHost() {
  const { sheet, closeSheet } = useApp();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeSheet(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [closeSheet]);
  if (!sheet) return null;
  return (
    <div className="scrim" onClick={e => { if (e.target === e.currentTarget) closeSheet(); }}>
      <div className="sheet" role="dialog" aria-modal="true">{sheet}</div>
    </div>
  );
}

export function Toast() {
  const { toastMsg } = useApp();
  return toastMsg ? <div className="toast" role="status">{toastMsg}</div> : null;
}

/** Standard sheet footer: secondary (Cancel) + primary. */
export function Buttons({ children }: { children: ReactNode }) {
  return <div className="btns">{children}</div>;
}
