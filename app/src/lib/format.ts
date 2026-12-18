// Date and name display helpers, ported from the reference HTML. Dates are YYYY-MM-DD strings.
import { MONTHS, type Lang } from './i18n';
import type { Project } from './types';

export function fdate(d: string, lang: Lang): string {
  const x = new Date(d + 'T00:00:00');
  return x.getDate() + ' ' + MONTHS[lang][x.getMonth()] + ' ' + x.getFullYear();
}

export function mlabel(d: string, lang: Lang): string {
  const x = new Date(d + 'T00:00:00');
  return MONTHS[lang][x.getMonth()] + ' ' + x.getFullYear();
}

export function todayISO(): string {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

export const pname = (p: Project, lang: Lang) => (lang === 'ta' && p.nameTa ? p.nameTa : p.name);
export const ploc = (p: Project, lang: Lang) => (lang === 'ta' && p.locTa ? p.locTa : p.loc);
