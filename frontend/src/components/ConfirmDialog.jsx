import { useState } from 'react';
import { formatMoney } from '../format';
import Modal from './Modal';

// Confirmation dialog shown before deleting an expense.
export default function ConfirmDialog({ expense, onCancel, onConfirm }) {
  const [busy, setBusy] = useState(false);

  // Run the delete, disabling the button while it's in progress.
  async function confirm() {
    setBusy(true);
    await onConfirm(expense);
    setBusy(false);
  }

  return (
    <Modal open={!!expense} onClose={onCancel} title="Delete expense?" size="sm">
      {expense && (
        <>
          <div className="modal-content">
            <p className="muted">
              <strong className="text">{expense.title}</strong> ({formatMoney(expense.amount)}) will be permanently
              deleted. This can't be undone.
            </p>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" data-autofocus onClick={onCancel}>Cancel</button>
            <button type="button" className="btn btn-danger" disabled={busy} onClick={confirm}>
              {busy ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
