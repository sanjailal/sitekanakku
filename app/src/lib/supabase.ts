import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** Null until app/.env.local is filled in; the app falls back to local demo data. */
export const supabase = url && anonKey ? createClient(url, anonKey) : null;

/** Supabase stores phone numbers as digits with country code: "98400 12345" → "919840012345". */
export function normalizePhone(input: string, countryCode = '91'): string {
  const d = input.replace(/\D/g, '').replace(/^0+/, '');
  return d.length === 10 ? countryCode + d : d;
}
