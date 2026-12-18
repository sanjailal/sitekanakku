// Simple data-entry forms shown in the bottom sheet.
import { useState, type FormEvent } from 'react';
import { usernameFrom } from '../lib/legacy';
import { normalizePhone } from '../lib/supabase';
import { pname, todayISO } from '../lib/format';
import { parseAmount } from '../lib/money';
import type { PartyType, ProjectStatus, Role } from '../lib/types';
import { AmountInput, PhoneInput } from '../components/Inputs';
import { useApp } from '../state/AppContext';

interface Field {
  k: string;
  l: string;
  ph?: string;
  v?: string;
  type?: 'text' | 'date' | 'select' | 'amount' | 'phone';
  opts?: [string, string][];
}

/** Renders fields; onSave returns an error message to show, or nothing to close and save. */
function FormSheet({ title, fields, onSave }: { title: string; fields: Field[]; onSave: (v: Record<string, string>) => string | void }) {
  const { t, closeSheet, toast } = useApp();
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(fields.map(f => [f.k, f.v ?? ''])));
  const [err, setErr] = useState('');
  function submit(e: FormEvent) {
    e.preventDefault();
    const trimmed = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x.trim()]));
    const e2 = onSave(trimmed);
    if (e2) return setErr(e2);
    closeSheet();
    toast(t('saved'));
  }
  return (
    <>
      <h2>{title}</h2>
      <form onSubmit={submit} noValidate>
        {fields.map((f, i) => (
          <div className="f" key={f.k}>
            <label htmlFor={`g-${f.k}`}>{f.l}</label>
            {f.type === 'select' ? (
              <select id={`g-${f.k}`} value={v[f.k]} onChange={e => setV({ ...v, [f.k]: e.target.value })}>
                {f.opts!.map(([val, label]) => <option key={val} value={val}>{label}</option>)}
              </select>
            ) : f.type === 'amount' ? (
              <AmountInput id={`g-${f.k}`} placeholder={f.ph} autoFocus={i === 0} value={v[f.k]} onValue={x => setV({ ...v, [f.k]: x })} />
            ) : f.type === 'phone' ? (
              <PhoneInput id={`g-${f.k}`} placeholder={f.ph} autoFocus={i === 0} value={v[f.k]} onValue={x => setV({ ...v, [f.k]: x })} />
            ) : (
              <input id={`g-${f.k}`} type={f.type ?? 'text'} placeholder={f.ph}
                autoFocus={i === 0} value={v[f.k]} onChange={e => setV({ ...v, [f.k]: e.target.value })} />
            )}
          </div>
        ))}
        {err && <div className="err">{err}</div>}
        <div className="btns">
          <button type="button" className="btn" onClick={closeSheet}>{t('cancel')}</button>
          <button className="btn pri" type="submit">{t('save')}</button>
        </div>
      </form>
    </>
  );
}

export function ProjectForm() {
  const { t, actions } = useApp();
  return (
    <FormSheet title={t('newProject')} fields={[
      { k: 'name', l: t('name'), ph: 'Lakshmi Residence' },
      { k: 'loc', l: t('location'), ph: 'Adyar, Chennai' },
      { k: 'client', l: t('client'), ph: 'Mr. Ravi' },
      { k: 'budget', l: t('budget'), type: 'amount', ph: '65,00,000' },
      { k: 'status', l: t('status'), type: 'select', v: 'planning', opts: [['planning', t('planning')], ['ongoing', t('ongoing')], ['completed', t('completed')]] },
      { k: 'start', l: t('start'), type: 'date', v: todayISO() },
      { k: 'end', l: t('end'), type: 'date' },
    ]} onSave={v => {
      if (!v.name) return t('needName');
      const start = v.start || todayISO();
      actions.addProject({ name: v.name, loc: v.loc, client: v.client, budgetPaise: parseAmount(v.budget), status: v.status as ProjectStatus, start, end: v.end || start });
    }} />
  );
}

export function MilestoneForm({ projectId }: { projectId: string }) {
  const { t, actions } = useApp();
  return (
    <FormSheet title={t('addMs')} fields={[
      { k: 'label', l: t('stage'), ph: 'Lintel level' },
      { k: 'amt', l: t('amount'), type: 'amount', ph: '8,00,000' },
      { k: 'due', l: t('date'), type: 'date', v: todayISO() },
    ]} onSave={v => {
      if (!v.label) return t('needName');
      const amountPaise = parseAmount(v.amt);
      if (amountPaise <= 0) return t('needAmt');
      actions.addMilestone(projectId, { label: v.label, amountPaise, due: v.due || todayISO() });
    }} />
  );
}

export function PartyForm({ type }: { type: PartyType }) {
  const { t, actions } = useApp();
  return (
    <FormSheet title={t(type === 'contractor' ? 'addContractor' : 'addVendor')} fields={[
      { k: 'name', l: t('name') },
      { k: 'trade', l: t('trade'), ph: type === 'vendor' ? 'Bricks' : 'Carpentry' },
      { k: 'phone', l: t('phone'), type: 'phone', ph: '98400 12345' },
    ]} onSave={v => {
      if (!v.name) return t('needName');
      actions.addParty(type, { name: v.name, trade: v.trade, phone: v.phone });
    }} />
  );
}

export function MemberForm() {
  const { t, lang, data, roleName, actions } = useApp();
  const roles: Role[] = ['supervisor', 'accountant', 'client', 'owner'];
  return (
    <FormSheet title={t('addMember')} fields={[
      { k: 'name', l: t('name'), ph: 'Ravi' },
      { k: 'username', l: t('username'), ph: 'ravi' },
      { k: 'phone', l: t('phone'), type: 'phone', ph: '98400 12345' },
      { k: 'role', l: t('role'), type: 'select', v: 'supervisor', opts: roles.map(r => [r, roleName(r)]) },
      { k: 'site', l: t('sitesLabel'), type: 'select', v: '', opts: [['', t('allSites')], ...data.projects.map(p => [p.id, pname(p, lang)] as [string, string])] },
    ]} onSave={v => {
      if (!v.name) return t('needName');
      const username = (v.username || usernameFrom(v.name)).toLowerCase();
      if (!/^[a-z0-9._-]{2,20}$/.test(username)) return t('badUsername');
      if (data.members.some(m => m.username === username)) return t('usernameTaken');
      const role = v.role as Role;
      if ((role === 'supervisor' || role === 'client') && !v.site) return t('pickSite');
      actions.addMember({ name: v.name, username, phone: v.phone ? normalizePhone(v.phone) : '', role, sites: v.site ? [v.site] : [] });
    }} />
  );
}
