// Single place to change the display currency.
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

export const CURRENCY_SYMBOL = '₹';
export const formatMoney = (amount) => money.format(amount);
export const pluralize = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Local date as YYYY-MM-DD (toISOString would use UTC and can be off by a day).
export const today = () => new Date().toLocaleDateString('en-CA');
export const currentMonth = () => today().slice(0, 7);

const parse = (iso) => new Date(`${iso}T00:00:00`);

export const formatDate = (iso) =>
  parse(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export const monthLabel = (month) =>
  parse(`${month}-01`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

export const monthShort = (month) => parse(`${month}-01`).toLocaleDateString('en-IN', { month: 'short' });

export function shiftMonth(month, delta) {
  const [year, m] = month.split('-').map(Number);
  const d = new Date(year, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
