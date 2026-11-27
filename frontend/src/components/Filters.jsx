import { Search, X } from 'lucide-react';

export const EMPTY_FILTERS = { q: '', category: '', from: '', to: '' };

// Search, category and date-range controls above the expense table.
export default function Filters({ categories, filters, onChange, rangeError }) {
  // onChange handler that updates one filter field.
  const set = (field) => (e) => onChange({ ...filters, [field]: e.target.value });
  const active = Object.values(filters).some((v) => v.trim());

  return (
    <div className="toolbar">
      <div className="toolbar-row">
        <div className="input input-affix search">
          <Search size={16} aria-hidden="true" />
          <input type="search" placeholder="Search by title" aria-label="Search by title"
                 value={filters.q} onChange={set('q')} />
        </div>
        <select className="input select" aria-label="Filter by category" value={filters.category} onChange={set('category')}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </select>
        <div className="input date-range" aria-invalid={!!rangeError}>
          <input type="date" aria-label="From date" value={filters.from} max={filters.to || undefined} onChange={set('from')} />
          <span aria-hidden="true">→</span>
          <input type="date" aria-label="To date" value={filters.to} min={filters.from || undefined} onChange={set('to')} />
        </div>
        {active && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(EMPTY_FILTERS)}>
            <X size={14} /> Clear
          </button>
        )}
      </div>
      {rangeError && <p className="field-error" role="alert">{rangeError}</p>}
    </div>
  );
}
