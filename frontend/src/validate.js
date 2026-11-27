import { today } from './format';

// Mirrors the backend rules so users get instant feedback; the server still validates.
export const LIMITS = { title: 100, note: 500, amount: 1_000_000_000 };

// Strip spaces and thousands separators from a typed amount.
export const normalizeAmount = (value) => String(value).trim().replace(/,/g, '');

// Check the form; returns { field: message } for each problem (an empty object means valid).
export function validateExpense(form) {
  const errors = {};

  const title = form.title.trim();
  if (!title) errors.title = 'Title is required.';
  else if (title.length > LIMITS.title) errors.title = `Title can be at most ${LIMITS.title} characters.`;

  const amount = normalizeAmount(form.amount);
  if (!amount) errors.amount = 'Amount is required.';
  else if (!/^\d+(\.\d{1,2})?$/.test(amount)) errors.amount = 'Enter a number with up to 2 decimals, e.g. 250 or 99.50.';
  else if (Number(amount) <= 0) errors.amount = 'Amount must be greater than 0.';
  else if (Number(amount) > LIMITS.amount) errors.amount = 'Amount is too large.';

  if (!form.category) errors.category = 'Pick a category.';

  if (!form.date) errors.date = 'Enter a valid date.';
  else if (form.date > today()) errors.date = "Date can't be in the future.";
  else if (form.date < '1900-01-01') errors.date = 'Date is too far in the past.';

  if (form.note.length > LIMITS.note) errors.note = `Note can be at most ${LIMITS.note} characters.`;

  return errors;
}

// Return an error message if the 'from' date is after the 'to' date.
export const validateRange = ({ from, to }) =>
  from && to && from > to ? "'From' date must be on or before the 'To' date." : '';
