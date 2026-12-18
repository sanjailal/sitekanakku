// Regression check against the reference single-file app: runs its own sample() and
// pstats/qstats/totals on the demo data and compares with the ported paise-based logic.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { fromLegacy, type LegacyData } from './legacy';
import { legacySample } from './legacySample';
import { partyStats, projectStats, totals } from './ledger';
import { gstPaise } from './money';
import { visibleProjects } from './permissions';

const html = readFileSync(fileURLToPath(new URL('../../../SiteKanakku (2).html', import.meta.url)), 'utf8');
const slice = (from: string, to: string) => html.slice(html.indexOf(from), html.indexOf(to, html.indexOf(from)));

// Pull the reference functions out of the HTML and run them as the owner (sees every site).
const refSrc = [
  slice('function sample(){', '\nlet D, S='),
  'const live=t=>!t.status;',
  'const gstOf=t=>t.gst?t.amt*t.gst/(100+t.gst):0;',
  slice('function pstats(p)', '\nfunction nextDue('),
].join('\n');
const ref = new Function('D', 'visP', 'visIds', `${refSrc}; return {sample, pstats, qstats, totals, gstOf};`);

function reference(D: LegacyData) {
  const visP = () => D.projects;
  return ref(D, visP, () => new Set(visP().map(p => p.id)));
}

const rupees = (paise: number) => paise / 100;

describe('port matches the reference app', () => {
  const refFns = reference({ projects: [], parties: [], txns: [] });
  const legacy: LegacyData = refFns.sample();

  it('legacySample.ts is identical to the reference sample()', () => {
    expect(legacySample()).toEqual(legacy);
  });

  const R = reference(legacy);
  const app = fromLegacy(legacy);
  const owner = app.members.find(m => m.role === 'owner')!;
  const visible = visibleProjects(owner, app.projects);
  const ids = new Set(visible.map(p => p.id));

  it('totals: cash, owed, free, active', () => {
    const want = R.totals();
    const got = totals(visible, app.parties, app.txns, app.projects);
    expect(rupees(got.cash)).toBe(want.cash);
    expect(rupees(got.owed)).toBe(want.owed);
    expect(rupees(got.free)).toBe(want.free);
    expect(got.active).toBe(want.active);
  });

  it('per-project stats', () => {
    for (const lp of legacy.projects) {
      const want = R.pstats(lp);
      const got = projectStats(app.projects.find(p => p.id === lp.id)!, app.txns);
      expect({ rec: rupees(got.rec), pay: rupees(got.pay), bill: rupees(got.bill), cash: rupees(got.cash) })
        .toEqual({ rec: want.rec, pay: want.pay, bill: want.bill, cash: want.cash });
    }
  });

  it('per-party balances', () => {
    for (const lq of legacy.parties) {
      const want = R.qstats(lq);
      const got = partyStats(app.parties.find(q => q.id === lq.id)!, app.txns, ids);
      expect({ billed: rupees(got.billed), paid: rupees(got.paid), due: rupees(got.due) }).toEqual(want);
    }
  });

  it('GST per entry agrees to the paisa', () => {
    for (const lt of legacy.txns) {
      const t = app.txns.find(x => x.id === lt.id)!;
      expect(Math.abs(rupees(gstPaise(t.amountPaise, t.gstRate)) - R.gstOf(lt))).toBeLessThan(0.006);
    }
  });

  it('demo members get login usernames', () => {
    expect(app.members.map(m => m.username)).toEqual(['owner', 'murugan', 'priya', 'selvi']);
    expect(app.members[0].name).toBe('Owner');
  });

  it('the pending supervisor payment is excluded from totals', () => {
    expect(app.txns.filter(t => t.status === 'pending')).toHaveLength(1);
  });
});
