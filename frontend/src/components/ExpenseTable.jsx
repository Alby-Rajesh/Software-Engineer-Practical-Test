import { CalendarX2, Inbox, Pencil, Plus, SearchX, Trash } from 'lucide-react';
import { categoryMeta } from '../categories';
import { formatDate, formatMoney, pluralize } from '../format';
import EmptyState from './EmptyState';

// Expense table, plus the loading, empty, no-match and invalid-range states.
export default function ExpenseTable({
  expenses, loading, hasFilters, rangeError, onAdd, onEdit, onDelete, onClearFilters,
}) {
  if (rangeError) {
    return <EmptyState Icon={CalendarX2} title="Invalid date range" text="The start date is after the end date. Adjust the range to see results." />;
  }
  if (loading && !expenses.length) return <p className="muted pad center">Loading expenses…</p>;
  if (!expenses.length) {
    return hasFilters ? (
      <EmptyState Icon={SearchX} title="No matching expenses" text="Try a different search term, category or date range.">
        <button className="btn btn-secondary" onClick={onClearFilters}>Clear filters</button>
      </EmptyState>
    ) : (
      <EmptyState Icon={Inbox} title="No expenses yet" text="Start tracking by adding your first expense.">
        <button className="btn btn-primary" onClick={onAdd}><Plus size={16} /> Add expense</button>
      </EmptyState>
    );
  }

  // Sum in paise to avoid float drift.
  const total = expenses.reduce((sum, e) => sum + Math.round(e.amount * 100), 0) / 100;

  return (
    <div className={loading ? 'is-stale' : ''}>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Expense</th>
              <th>Category</th>
              <th>Date</th>
              <th className="num">Amount</th>
              <th><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {expenses.map((e) => {
              const { Icon, color } = categoryMeta(e.category);
              return (
                <tr key={e.id}>
                  <td>
                    <div className="cell-expense">
                      <span className="cat-icon" style={{ '--c': color }}><Icon size={16} /></span>
                      <div>
                        <div className="cell-title">{e.title}</div>
                        {e.note && <div className="cell-note">{e.note}</div>}
                      </div>
                    </div>
                  </td>
                  <td><span className="cat-tag"><span className="dot" style={{ background: color }} />{e.category}</span></td>
                  <td className="nowrap muted">{formatDate(e.date)}</td>
                  <td className="num">{formatMoney(e.amount)}</td>
                  <td className="row-actions">
                    <button className="icon-btn" title="Edit" aria-label={`Edit ${e.title}`} onClick={() => onEdit(e)}>
                      <Pencil size={15} />
                    </button>
                    <button className="icon-btn icon-btn-danger" title="Delete" aria-label={`Delete ${e.title}`} onClick={() => onDelete(e)}>
                      <Trash size={15} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="table-footer">
        <span>{pluralize(expenses.length, 'expense')}{hasFilters && ' matching filters'}</span>
        <span>Total <strong>{formatMoney(total)}</strong></span>
      </div>
    </div>
  );
}
