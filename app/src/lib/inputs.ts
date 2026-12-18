// Input sanitisers for amount and phone fields.

/** Keeps digits and one decimal point (2 places), grouped the Indian way: 2,50,000.50 */
export function cleanAmount(raw: string): string {
  let s = raw.replace(/[^\d.]/g, '');
  const dot = s.indexOf('.');
  if (dot >= 0) s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, '').slice(0, 2);
  const [rawInt, dec] = s.split('.') as [string, string | undefined];
  const int = rawInt.replace(/^0+(?=\d)/, '').slice(0, 11); // up to ₹999 Cr
  const grouped = int ? Number(int).toLocaleString('en-IN') : dec !== undefined ? '0' : '';
  return dec !== undefined ? grouped + '.' + dec : grouped;
}

/** Digits, spaces and a leading +, at most 15 digits. */
export function cleanPhone(raw: string): string {
  const plus = raw.trimStart().startsWith('+') ? '+' : '';
  let digits = 0;
  const body = raw.replace(/[^\d ]/g, '').replace(/\s+/g, ' ').replace(/\d/g, d => (++digits <= 15 ? d : ''));
  return (plus + body).trimStart();
}
