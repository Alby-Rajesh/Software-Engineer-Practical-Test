import { PieChart } from 'lucide-react';
import { categoryMeta } from '../categories';
import { formatMoney, monthLabel, pluralize } from '../format';
import EmptyState from './EmptyState';

// Spending per category as ranked horizontal bars.
// Names, amounts and shares are always visible, so colour is never the only cue.
export default function CategoryBreakdown({ summary, month, stale }) {
  const rows = summary?.by_category ?? [];
  const total = summary?.total ?? 0;

  return (
    <section className={`card breakdown${stale ? ' is-stale' : ''}`}>
      <div className="card-header">
        <div>
          <h2>Spending by category</h2>
          <p className="muted">{monthLabel(month)}</p>
        </div>
      </div>

      {!summary ? (
        <p className="muted pad">Loading…</p>
      ) : rows.length === 0 ? (
        <EmptyState small Icon={PieChart} title="Nothing spent this month"
                    text={`Expenses dated in ${monthLabel(month)} will appear here.`} />
      ) : (
        <ul className="breakdown-list">
          {rows.map(({ category, total: amount, count }) => {
            const { Icon, color } = categoryMeta(category);
            const pct = total ? (amount / total) * 100 : 0;
            return (
              <li key={category} style={{ '--c': color }}
                  title={`${category}: ${formatMoney(amount)} · ${Math.round(pct)}% · ${pluralize(count, 'expense')}`}>
                <div className="breakdown-row">
                  <span className="cat-icon"><Icon size={15} /></span>
                  <span className="breakdown-name">
                    {category}
                    <small>{pluralize(count, 'expense')}</small>
                  </span>
                  <span className="breakdown-value">
                    {formatMoney(amount)}
                    <small>{Math.round(pct)}%</small>
                  </span>
                </div>
                <div className="bar-track"><div className="bar-fill" style={{ width: `${Math.max(pct, 1)}%` }} /></div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
