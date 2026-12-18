// App state for demo / offline mode: data, current user, language, navigation, sheets and toasts.
// Every mutation goes through `actions`, which mirror the rules the database enforces, so the
// Supabase-backed version can replace this provider without touching the screens.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { I18N, translate, type Lang } from '../lib/i18n';
import type { AppData } from '../lib/legacy';
import { full } from '../lib/money';
import { can as roleCan, needsApproval, UNDO_WINDOW_MS, visibleProjects, type Capability } from '../lib/permissions';
import type { Member, PartyType, ProjectStatus, Role, TxnKind } from '../lib/types';
import { demoData, loadSaved, save } from './storage';

export type Tab = 'projects' | 'contractors' | 'vendors' | 'gst' | 'more';
export type Filter = 'all' | ProjectStatus;
export type Sort = 'recent' | 'name' | 'cash';

export interface Nav {
  tab: Tab;
  pid: string | null; // open project
  qid: string | null; // open contractor / supplier
  filter: Filter;
  sort: Sort;
  q: string; // search text; non-empty shows search results instead of the tab
}

export interface NewTxn {
  projectId: string;
  kind: TxnKind;
  amountPaise: number;
  gstRate: number;
  partyId: string | null;
  date: string;
  note: string;
}

const id = () => crypto.randomUUID();
/** Stand-in while logged out: no capabilities, no sites. */
const GUEST: Member = { id: '', name: '', role: 'client', phone: '', sites: [], username: '' };
const now = () => new Date().toISOString();

function useAppState() {
  const [saved, setSaved] = useState(loadSaved);
  const { data, lang, uid } = saved;
  const [nav, setNavState] = useState<Nav>({ tab: 'projects', pid: null, qid: null, filter: 'all', sort: 'recent', q: '' });
  const [sheet, setSheet] = useState<ReactNode>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  useEffect(() => save(saved), [saved]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  const current = data.members.find(m => m.id === uid);
  const loggedIn = !!current;
  const me: Member = current ?? GUEST;
  const t = useCallback((k: string) => translate(lang, k), [lang]);
  const can = useCallback((c: Capability) => roleCan(me.role, c), [me.role]);
  const visible = useMemo(() => visibleProjects(me, data.projects), [me, data.projects]);
  const roleName = useCallback((r: Role) => t(r === 'client' ? 'clientRole' : r), [t]);
  const uname = useCallback((mid: string) => data.members.find(m => m.id === mid)?.name ?? '', [data.members]);

  const setNav = useCallback((patch: Partial<Nav>) => setNavState(n => ({ ...n, ...patch })), []);
  const openSheet = useCallback((node: ReactNode) => setSheet(node), []);
  const closeSheet = useCallback(() => setSheet(null), []);
  const toast = useCallback((m: string) => {
    window.clearTimeout(toastTimer.current);
    setToastMsg(m);
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 1800);
  }, []);

  /** Apply a change to the data and append to the activity log in one step. */
  const update = useCallback((fn: (d: AppData) => AppData, logMsg?: string) => {
    setSaved(s => {
      let d = fn(s.data);
      if (logMsg && s.uid) d = { ...d, log: [{ at: now(), by: s.uid, msg: logMsg }, ...d.log] };
      return { ...s, data: d };
    });
  }, []);

  const kindEn = (k: TxnKind) => I18N.en[k];

  const actions = {
    setLang: (l: Lang) => setSaved(s => ({ ...s, lang: l })),
    /** Demo login: a known username signs in. Returns false if no such member. */
    login: (username: string): boolean => {
      const m = data.members.find(x => x.username === username.trim().toLowerCase());
      if (!m) return false;
      setSaved(s => ({ ...s, uid: m.id }));
      setNavState({ tab: 'projects', pid: null, qid: null, filter: 'all', sort: 'recent', q: '' });
      setSheet(null);
      return true;
    },
    logout: () => {
      setSaved(s => ({ ...s, uid: null }));
      setSheet(null);
    },
    reset: () => {
      setSaved(s => ({ ...s, data: demoData() }));
      setNav({ pid: null, qid: null });
    },

    addTxn: (n: NewTxn) => {
      const pending = needsApproval(me.role, n.kind, n.amountPaise);
      update(
        d => ({ ...d, sample: false, txns: [...d.txns, { ...n, id: id(), createdBy: me.id, createdAt: now(), status: pending ? 'pending' : 'approved' }] }),
        t('added') + ': ' + kindEn(n.kind) + ' ' + full(n.amountPaise) + (pending ? ' (waiting for approval)' : ''),
      );
    },
    deleteTxn: (tid: string) => {
      const x = data.txns.find(y => y.id === tid);
      if (!x || !can('edit')) return;
      update(d => ({ ...d, txns: d.txns.filter(y => y.id !== tid) }), t('deletedEntry') + ': ' + kindEn(x.kind) + ' ' + full(x.amountPaise));
    },
    /** A supervisor can take back their own entry within 15 minutes. */
    undoTxn: (tid: string) => {
      const x = data.txns.find(y => y.id === tid);
      if (!x || x.createdBy !== me.id || !x.createdAt || Date.now() - Date.parse(x.createdAt) > UNDO_WINDOW_MS) return;
      update(d => ({ ...d, txns: d.txns.filter(y => y.id !== tid) }), t('undo') + ': ' + kindEn(x.kind) + ' ' + full(x.amountPaise));
    },
    setTxnStatus: (tid: string, status: 'approved' | 'rejected') => {
      const x = data.txns.find(y => y.id === tid);
      if (!x || !can('edit')) return;
      update(
        d => ({ ...d, txns: d.txns.map(y => (y.id === tid ? { ...y, status } : y)) }),
        t(status === 'approved' ? 'approvedLbl' : 'rejectedLbl') + ': ' + kindEn(x.kind) + ' ' + full(x.amountPaise) + ' (' + uname(x.createdBy) + ')',
      );
    },

    addProject: (p: { name: string; loc: string; client: string; budgetPaise: number; status: ProjectStatus; start: string; end: string }) =>
      update(d => ({ ...d, projects: [{ ...p, id: id(), milestones: [] }, ...d.projects] })),
    setProjectStatus: (pid: string, status: ProjectStatus) =>
      update(d => ({ ...d, projects: d.projects.map(p => (p.id === pid ? { ...p, status } : p)) })),
    addMilestone: (pid: string, m: { label: string; amountPaise: number; due: string }) =>
      update(d => ({ ...d, projects: d.projects.map(p => (p.id === pid ? { ...p, milestones: [...p.milestones, { ...m, id: id(), paid: false }] } : p)) })),
    setMilestonePaid: (pid: string, mid: string, paid: boolean) =>
      update(d => ({ ...d, projects: d.projects.map(p => (p.id === pid ? { ...p, milestones: p.milestones.map(m => (m.id === mid ? { ...m, paid } : m)) } : p)) })),

    addParty: (type: PartyType, q: { name: string; trade: string; phone: string }) =>
      update(d => ({ ...d, parties: [...d.parties, { ...q, type, id: id() }] })),

    addMember: (m: Omit<Member, 'id'>) =>
      update(d => ({ ...d, members: [...d.members, { ...m, id: id() }] }), t('added') + ': ' + m.name + ' (' + roleName(m.role) + ')'),
    removeMember: (mid: string) => {
      const m = data.members.find(x => x.id === mid);
      if (!m || !can('team')) return;
      update(d => ({ ...d, members: d.members.filter(x => x.id !== mid) }), t('removed') + ': ' + m.name);
    },

    requestFix: (txnId: string, body: string) =>
      update(d => ({ ...d, requests: [...d.requests, { id: id(), txnId, createdBy: me.id, body, createdAt: now() }] }), t('reqFix') + ': ' + body),
    resolveRequest: (rid: string) => update(d => ({ ...d, requests: d.requests.filter(r => r.id !== rid) })),
  };

  return { data, lang, me, loggedIn, t, can, visible, roleName, uname, nav, setNav, sheet, openSheet, closeSheet, toastMsg, toast, actions };
}

export type AppApi = ReturnType<typeof useAppState>;
const Ctx = createContext<AppApi | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const api = useAppState();
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApp(): AppApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp outside AppProvider');
  return v;
}
