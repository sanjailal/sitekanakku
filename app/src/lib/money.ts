// Money helpers. Everything is stored and summed as integer paise; convert only at the edges.

export const toPaise = (rupees: number) => Math.round(rupees * 100);

/** Parse user input like "2,50,000" or "₹ 2500.50" into paise. */
export const parseAmount = (s: string) => toPaise(Number(String(s).replace(/[^\d.]/g, '')) || 0);

/** GST contained in a GST-inclusive amount: amt × rate ÷ (100 + rate), rounded to the paisa. */
export const gstPaise = (amountPaise: number, rate: number) =>
  rate ? Math.round((amountPaise * rate) / (100 + rate)) : 0;

/** Compact Indian format: ₹78 L, ₹1.25 Cr, ₹38,000. */
export function money(paise: number): string {
  const v = paise / 100;
  const a = Math.abs(v);
  const s = v < 0 ? '−' : '';
  if (a >= 1e7) return s + '₹' + (a / 1e7).toFixed(2).replace(/\.?0+$/, '') + ' Cr';
  if (a >= 1e5) return s + '₹' + (a / 1e5).toFixed(1).replace(/\.0$/, '') + ' L';
  return s + '₹' + Math.round(a).toLocaleString('en-IN');
}

/** Full Indian grouping, whole rupees: ₹12,34,567. */
export const full = (paise: number) => '₹' + Math.round(paise / 100).toLocaleString('en-IN');
