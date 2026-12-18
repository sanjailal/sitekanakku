// Local persistence for demo / offline mode. Reads the old single-file app's data once if present.
import { fromLegacy, LEGACY_STORAGE_KEY, usernameFrom, type AppData, type LegacyData } from '../lib/legacy';
import { legacySample } from '../lib/legacySample';
import type { Lang } from '../lib/i18n';

const KEY = 'sitekanakku-v3';

/** uid is the signed-in member, or null when logged out. */
export interface Saved { data: AppData; lang: Lang; uid: string | null }

export const demoData = (): AppData => fromLegacy(legacySample());

export function loadSaved(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return withUsernames(JSON.parse(raw) as Saved);
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy) {
      const o = JSON.parse(legacy) as { data: LegacyData; lang?: Lang; uid?: string };
      return { data: fromLegacy(o.data), lang: o.lang ?? 'en', uid: null };
    }
  } catch {
    // Unreadable storage: fall through to the demo set.
  }
  return { data: demoData(), lang: 'en', uid: null };
}

/** Data saved before logins existed has no usernames; fill them in. */
function withUsernames(s: Saved): Saved {
  if (s.data.members.every(m => m.username)) return s;
  const demo = demoData().members;
  return {
    ...s,
    data: {
      ...s.data,
      members: s.data.members.map(m => ({ ...m, username: m.username || demo.find(d => d.id === m.id)?.username || usernameFrom(m.name) })),
    },
  };
}

export function save(s: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Storage full or blocked; the session keeps working in memory.
  }
}
