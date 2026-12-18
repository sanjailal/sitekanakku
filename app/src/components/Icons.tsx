// Inline SVG icons from the reference HTML.
const base = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, 'aria-hidden': true } as const;

export const Icon = {
  grid: () => <svg {...base}><path d="M3 21V10l9-6 9 6v11" /><path d="M9 21v-6h6v6" /></svg>,
  hat: () => <svg {...base}><path d="M4 16a8 8 0 0 1 16 0" /><path d="M2 16h20v3H2z" /><path d="M10 8V5h4v3" /></svg>,
  truck: () => <svg {...base}><path d="M2 6h12v10H2zM14 10h4l4 4v2h-8" /><circle cx="6" cy="18" r="2" /><circle cx="18" cy="18" r="2" /></svg>,
  receipt: () => <svg {...base}><path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z" /><path d="M9 8h6M9 12h6" /></svg>,
  dots: () => <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>,
  plus: () => <svg {...base} strokeWidth={2.4} strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>,
  search: () => <svg {...base}><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>,
  globe: () => <svg {...base}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></svg>,
  user: () => <svg {...base}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>,
  mark: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M4 20V11l8-6 8 6v9" stroke="#fff" strokeWidth="2.4" />
      <path d="M9 20v-5h6v5" stroke="#E9A21A" strokeWidth="2.4" />
    </svg>
  ),
};
