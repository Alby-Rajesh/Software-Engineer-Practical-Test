// Single place to change the display currency.
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

export const CURRENCY_SYMBOL = '₹';

// Format a number as currency, e.g. 1500 -> ₹1,500.00.
export const formatMoney = (amount) => money.format(amount);

// "1 expense" / "3 expenses".
export const pluralize = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Today's local date as YYYY-MM-DD (toISOString would use UTC and can be off by a day).
export const today = () => new Date().toLocaleDateString('en-CA');

// Current month as YYYY-MM.
export const currentMonth = () => today().slice(0, 7);

// Parse YYYY-MM-DD as a local date (not UTC).
const parse = (iso) => new Date(`${iso}T00:00:00`);

// Readable date, e.g. "25 Nov 2026".
export const formatDate = (iso) =>
  parse(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

// Full month name, e.g. "November 2026".
export const monthLabel = (month) =>
  parse(`${month}-01`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

// Short month name, e.g. "Nov".
export const monthShort = (month) => parse(`${month}-01`).toLocaleDateString('en-IN', { month: 'short' });

// Move a YYYY-MM month forward or back by `delta` months.
export function shiftMonth(month, delta) {
  const [year, m] = month.split('-').map(Number);
  const d = new Date(year, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
