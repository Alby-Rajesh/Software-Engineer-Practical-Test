import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, RotateCw, Wallet } from 'lucide-react';
import { api } from './api';
import { currentMonth, monthLabel, shiftMonth } from './format';
import { validateRange } from './validate';
import CategoryBreakdown from './components/CategoryBreakdown';
import ConfirmDialog from './components/ConfirmDialog';
import ExpenseDialog from './components/ExpenseDialog';
import ExpenseTable from './components/ExpenseTable';
import Filters, { EMPTY_FILTERS } from './components/Filters';
import StatCards from './components/StatCards';
import Toast from './components/Toast';

// Return `value` only after it has stopped changing for `delay` ms.
function useDebounced(value, delay) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

// Main page: owns all data and state, and wires the components together.
export default function App() {
  const [categories, setCategories] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState(null);
  const [month, setMonth] = useState(currentMonth);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [dialog, setDialog] = useState(null); // { expense } when the add/edit dialog is open
  const [toDelete, setToDelete] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [toast, setToast] = useState(null);
  const [version, setVersion] = useState(0); // bump to refetch after a change

  const query = useDebounced(filters, 250);
  const rangeError = validateRange(filters);
  const hasFilters = Object.values(filters).some((v) => v.trim());
  const summaryStale = summary && summary.month !== month;
  // Refetch the list and summary.
  const reload = () => setVersion((v) => v + 1);
  // Show a toast message.
  const notify = (text, type = 'success') => setToast({ text, type, id: Date.now() });

  // Load the category list once (retried by the Retry button if it failed).
  useEffect(() => {
    if (categories.length) return;
    api.categories().then(setCategories).catch((err) => setLoadError(err.message));
  }, [version]);

  // List: skip invalid ranges; abort stale requests so fast typing can't show old results.
  useEffect(() => {
    if (validateRange(query)) return;
    const ctrl = new AbortController();
    setLoading(true);
    api
      .list(query, ctrl.signal)
      .then((data) => {
        setExpenses(data);
        setLoadError('');
      })
      .catch((err) => err.name !== 'AbortError' && setLoadError(err.message))
      .finally(() => !ctrl.signal.aborted && setLoading(false));
    return () => ctrl.abort();
  }, [query, version]);

  // Summary for the selected month plus the previous one (for the month-over-month change).
  useEffect(() => {
    const ctrl = new AbortController();
    Promise.all([api.summary(month, ctrl.signal), api.summary(shiftMonth(month, -1), ctrl.signal)])
      .then(([current, previous]) => setSummary({ ...current, previousTotal: previous.total }))
      .catch((err) => err.name !== 'AbortError' && setLoadError(err.message));
    return () => ctrl.abort();
  }, [month, version]);

  // Create or update an expense from the dialog; validation errors are rethrown to the form.
  async function handleSave(payload) {
    const editing = dialog?.expense;
    try {
      if (editing) await api.update(editing.id, payload);
      else await api.create(payload);
      notify(editing ? 'Expense updated' : 'Expense added');
    } catch (err) {
      if (err.status !== 404) throw err; // the form shows validation errors
      notify('That expense no longer exists.', 'error');
    }
    setDialog(null);
    reload();
  }

  // Delete an expense after confirmation, then refresh.
  async function handleDelete(expense) {
    try {
      await api.remove(expense.id);
      notify('Expense deleted');
    } catch (err) {
      notify(err.status === 404 ? 'That expense was already deleted.' : err.message, 'error');
    }
    setToDelete(null);
    reload();
  }

  // Open the dialog for a new expense.
  const openNew = () => setDialog({ expense: null });

  return (
    <div className="app">
      <header className="topbar">
        <div className="container topbar-inner">
          <div className="brand">
            <span className="brand-mark"><Wallet size={18} /></span>
            Expense Tracker
          </div>
          <button className="btn btn-primary" onClick={openNew}><Plus size={16} /> New expense</button>
        </div>
      </header>

      <main className="container page">
        <div className="page-head">
          <div>
            <h1>Overview</h1>
            <p className="muted">Track, filter and understand where your money goes.</p>
          </div>
          <div className="month-switcher" role="group" aria-label="Summary month">
            <button className="icon-btn" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}>
              <ChevronLeft size={18} />
            </button>
            <span>{monthLabel(month)}</span>
            <button className="icon-btn" aria-label="Next month" disabled={month >= currentMonth()}
                    onClick={() => setMonth(shiftMonth(month, 1))}>
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        {loadError && (
          <div className="banner" role="alert">
            <span>{loadError}</span>
            <button className="btn btn-secondary btn-sm" onClick={reload}><RotateCw size={14} /> Retry</button>
          </div>
        )}

        <StatCards summary={summary} month={month} stale={summaryStale} />

        <div className="content-grid">
          <section className="card">
            <div className="card-header">
              <div>
                <h2>Expenses</h2>
                <p className="muted">All expenses, newest first.</p>
              </div>
            </div>
            <Filters categories={categories} filters={filters} onChange={setFilters} rangeError={rangeError} />
            <ExpenseTable
              expenses={expenses}
              loading={loading}
              hasFilters={hasFilters}
              rangeError={rangeError}
              onAdd={openNew}
              onEdit={(expense) => setDialog({ expense })}
              onDelete={setToDelete}
              onClearFilters={() => setFilters(EMPTY_FILTERS)}
            />
          </section>
          <CategoryBreakdown summary={summary} month={month} stale={summaryStale} />
        </div>
      </main>

      <ExpenseDialog
        open={!!dialog}
        expense={dialog?.expense}
        categories={categories}
        onClose={() => setDialog(null)}
        onSave={handleSave}
      />
      <ConfirmDialog expense={toDelete} onCancel={() => setToDelete(null)} onConfirm={handleDelete} />
      <Toast toast={toast} onDone={() => setToast(null)} />
    </div>
  );
}
