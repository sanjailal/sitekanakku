import { describe, expect, it } from 'vitest';
import { fromLegacy } from './legacy';
import { legacySample } from './legacySample';
import { visibleProjects } from './permissions';
import { search } from './search';

const d = fromLegacy(legacySample());
const as = (username: string) => {
  const me = d.members.find(m => m.username === username)!;
  return (q: string) => search(d, me, visibleProjects(me, d.projects), 'en', q);
};

describe('search', () => {
  it('finds sites, parties and entries for the owner', () => {
    const r = as('owner')('cement');
    expect(r.parties.map(x => x.name)).toEqual(['Ramco Cement Agency']);
    expect(r.txns.length).toBeGreaterThan(0);
    expect(as('owner')('velachery').projects.map(p => p.name)).toEqual(['Selvi Residence']);
  });
  it('matches amounts with or without commas', () => {
    expect(as('owner')('9,20,000').txns.length).toBe(2);
    expect(as('owner')('920000').txns.length).toBe(2);
  });
  it('matches Tamil names', () => {
    expect(as('owner')('செல்வி').projects).toHaveLength(1);
  });
  it('a supervisor only finds their site and never receipts', () => {
    const r = as('murugan');
    expect(r('rahman').projects).toHaveLength(0);
    expect(r('booking').txns).toHaveLength(0);
    expect(r('masonry').txns.every(t => t.projectId === 'p1')).toBe(true);
  });
  it('blank search returns nothing', () => {
    expect(as('owner')('  ').txns).toHaveLength(0);
  });
});
