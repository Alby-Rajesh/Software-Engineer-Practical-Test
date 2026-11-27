import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import { categoryMeta } from '../categories';
import { formatMoney, monthLabel, monthShort, pluralize, shiftMonth } from '../format';

// Month-over-month change in spending, e.g. "23% more than Oct".
function Delta({ total, previous, month }) {
  const prevLabel = monthShort(shiftMonth(month, -1));
  if (!previous) return <span className="muted">{total ? `No spending in ${prevLabel}` : '—'}</span>;

  const pct = Math.round(((total - previous) / previous) * 100);
  const Icon = pct > 0 ? TrendingUp : pct < 0 ? TrendingDown : Minus;
  const tone = pct > 0 ? 'delta-up' : pct < 0 ? 'delta-down' : 'muted';
  return (
    <span className={`delta ${tone}`}>
      <Icon size={14} />
      {pct === 0 ? 'Same as' : `${Math.abs(pct)}% ${pct > 0 ? 'more than' : 'less than'}`} {prevLabel}
    </span>
  );
}

// The four summary tiles for the selected month.
export default function StatCards({ summary, month, stale }) {
  const { total = 0, count = 0, by_category: rows = [], previousTotal = 0 } = summary ?? {};
  const top = rows[0];
  const TopIcon = top && categoryMeta(top.category).Icon;

  const tiles = [
    { label: 'Total spent', value: formatMoney(total), sub: <Delta total={total} previous={previousTotal} month={month} /> },
    { label: 'Expenses', value: count, sub: <span className="muted">in {monthLabel(month)}</span> },
    { label: 'Average expense', value: formatMoney(count ? total / count : 0), sub: <span className="muted">per expense</span> },
    {
      label: 'Top category',
      value: top ? (
        <span className="stat-category"><span className="cat-icon" style={{ '--c': categoryMeta(top.category).color }}><TopIcon size={16} /></span>{top.category}</span>
      ) : '—',
      sub: <span className="muted">{top ? `${formatMoney(top.total)} · ${Math.round((top.total / total) * 100)}% of total` : 'No spending yet'}</span>,
    },
  ];

  return (
    <section className={`stats${stale ? ' is-stale' : ''}`} aria-label={`Summary for ${monthLabel(month)}`}>
      {tiles.map((t) => (
        <div key={t.label} className="card stat">
          <p className="stat-label">{t.label}</p>
          <p className="stat-value">{summary ? t.value : '—'}</p>
          <p className="stat-sub">{summary ? t.sub : ' '}</p>
        </div>
      ))}
      <p className="sr-only">{summary && `${pluralize(count, 'expense')} totalling ${formatMoney(total)}`}</p>
    </section>
  );
}
