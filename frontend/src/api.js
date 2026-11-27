// Error carrying the HTTP status and per-field validation errors from the API.
export class ApiError extends Error {
  constructor(message, status, errors = {}) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

// Call the backend and return the parsed JSON; throws ApiError on network or HTTP errors.
async function request(path, { signal, ...options } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, { headers: { 'Content-Type': 'application/json' }, signal, ...options });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError("Can't reach the server. Is the backend running?", 0);
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message = data?.detail || Object.values(data?.errors ?? {})[0] || 'Something went wrong. Please try again.';
    throw new ApiError(message, res.status, data?.errors);
  }
  return data;
}

// Build a query string, skipping empty values.
const query = (params) =>
  new URLSearchParams(Object.entries(params).filter(([, v]) => v && String(v).trim())).toString();

// One function per API endpoint.
export const api = {
  categories: () => request('/categories'), // allowed categories
  list: (filters, signal) => request(`/expenses?${query(filters)}`, { signal }), // filtered list
  summary: (month, signal) => request(`/summary?${query({ month })}`, { signal }), // monthly summary
  create: (expense) => request('/expenses', { method: 'POST', body: JSON.stringify(expense) }), // add
  update: (id, expense) => request(`/expenses/${id}`, { method: 'PUT', body: JSON.stringify(expense) }), // edit
  remove: (id) => request(`/expenses/${id}`, { method: 'DELETE' }), // delete
};
