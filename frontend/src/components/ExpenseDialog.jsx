import { useState } from 'react';
import { categoryMeta } from '../categories';
import { CURRENCY_SYMBOL, today } from '../format';
import { LIMITS, normalizeAmount, validateExpense } from '../validate';
import Modal from './Modal';

// Form field with a label, optional hint and error message.
function Field({ id, label, hint, error, children }) {
  return (
    <div className="field">
      <div className="field-label">
        <label htmlFor={id}>{label}</label>
        {hint && <span className="hint">{hint}</span>}
      </div>
      {children}
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

// Add/edit form: validates locally, then calls onSave and shows any server errors.
function ExpenseForm({ expense, categories, onSave, onCancel }) {
  const [form, setForm] = useState(() =>
    expense
      ? { ...expense, amount: String(expense.amount) }
      : { title: '', amount: '', category: categories[0] ?? '', date: today(), note: '' }
  );
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  // Set one field and clear its error.
  const update = (field, value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined, form: undefined }));
  };
  // onChange handler for an input bound to `field`.
  const set = (field) => (e) => update(field, e.target.value);

  // Validate and save; on failure keep the dialog open and show the errors.
  async function submit(e) {
    e.preventDefault();
    const found = validateExpense(form);
    if (Object.keys(found).length) return setErrors(found);

    setSaving(true);
    try {
      await onSave({
        title: form.title.trim(),
        amount: Number(normalizeAmount(form.amount)),
        category: form.category,
        date: form.date,
        note: form.note.trim(),
      });
    } catch (err) {
      setErrors(Object.keys(err.errors ?? {}).length ? err.errors : { form: err.message });
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="modal-content">
        <Field id="title" label="Title" error={errors.title}>
          <input id="title" data-autofocus className="input" placeholder="e.g. Weekly groceries"
                 maxLength={LIMITS.title} value={form.title} aria-invalid={!!errors.title} onChange={set('title')} />
        </Field>

        <div className="grid-2">
          <Field id="amount" label="Amount" error={errors.amount}>
            <div className="input input-affix" aria-invalid={!!errors.amount}>
              <span>{CURRENCY_SYMBOL}</span>
              <input id="amount" inputMode="decimal" placeholder="0.00" autoComplete="off"
                     value={form.amount} onChange={set('amount')} />
            </div>
          </Field>
          <Field id="date" label="Date" error={errors.date}>
            <input id="date" type="date" className="input" max={today()}
                   value={form.date} aria-invalid={!!errors.date} onChange={set('date')} />
          </Field>
        </div>

        <Field id="category" label="Category" error={errors.category}>
          <div className="category-picker" role="radiogroup" aria-label="Category" id="category">
            {categories.map((c) => {
              const { Icon, color } = categoryMeta(c);
              const active = form.category === c;
              return (
                <button key={c} type="button" role="radio" aria-checked={active} style={{ '--c': color }}
                        className={`category-option${active ? ' is-active' : ''}`} onClick={() => update('category', c)}>
                  <span className="cat-icon"><Icon size={16} /></span>
                  {c}
                </button>
              );
            })}
          </div>
        </Field>

        <Field id="note" label="Note" hint={`${form.note.length}/${LIMITS.note}`} error={errors.note}>
          <textarea id="note" className="input" rows={3} placeholder="Optional details"
                    maxLength={LIMITS.note} value={form.note} onChange={set('note')} />
        </Field>

        {errors.form && <p className="form-error" role="alert">{errors.form}</p>}
      </div>

      <div className="modal-footer">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving…' : expense ? 'Save changes' : 'Add expense'}
        </button>
      </div>
    </form>
  );
}

// Dialog that opens a fresh form for a new or an existing expense.
export default function ExpenseDialog({ open, expense, categories, onClose, onSave }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={expense ? 'Edit expense' : 'New expense'}
      description={expense ? 'Update the details of this expense.' : 'Record a new expense.'}
    >
      <ExpenseForm key={expense?.id ?? 'new'} expense={expense} categories={categories} onSave={onSave} onCancel={onClose} />
    </Modal>
  );
}
