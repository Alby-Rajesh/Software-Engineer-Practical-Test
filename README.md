# Expense Tracker

A small web app to record expenses, view and filter them, and see a summary for each month.

- **Backend:** Python 3 + FastAPI + SQLite, a JSON REST API under `/api` (interactive docs at `/docs`)
- **Frontend:** React + Vite (needs Node.js)

One command builds the frontend and serves both on **http://127.0.0.1:8000**.

## Features

- Add an expense with title, amount (₹ INR), category, date and an optional note
- List all expenses, newest date first, showing every field
- Edit or delete any expense
- Monthly summary: total spent, number of expenses and a breakdown by category (current month by default, with previous/next month navigation)
- Filter the list by category, date range (from/to) and title search (case-insensitive)

Categories: Food, Transport, Shopping, Bills, Entertainment, Health, Other.

## Prerequisites

| Tool    | Version | Check with         |
|---------|---------|--------------------|
| Python  | 3.10+   | `python --version` (Windows: `py --version`) |
| Node.js | 18+ (LTS recommended) | `node --version` |

To install Node.js, use the LTS installer from https://nodejs.org, or:

```bash
# Windows
winget install OpenJS.NodeJS.LTS
# macOS
brew install node
```

## Running the app

Run these from the repository root, in a single terminal.

**Windows (PowerShell)**
```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python main.py
```

**macOS / Linux**
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python main.py
```

Then open **http://127.0.0.1:8000**.

`python main.py` does the following:
1. Runs `npm install` in `frontend/` the first time, then `npm run build` on every start.
2. Starts uvicorn on port 8000. It serves the React app at `/`, the API at `/api` and Swagger UI at `/docs`.
3. Creates the SQLite file `backend/expenses.db` and its schema on first run, so there is no separate migration step. To use a different file, set the `DATABASE` environment variable.

> - If PowerShell blocks `Activate.ps1`, run `Set-ExecutionPolicy -Scope Process Bypass` first, or skip activation and call `.\.venv\Scripts\python.exe main.py` directly.
> - If you get `npm not found` right after installing Node.js, open a new terminal so it picks up the updated PATH.
> - Recent npm versions may warn that `esbuild` has an install script that isn't approved. You can ignore this; the app builds without it.

### Optional: frontend hot reload (development)

To see frontend changes instantly without rebuilding, run `npm run dev` in `frontend/` in a second terminal while `python main.py` is running. Then open **http://localhost:5173**. Vite proxies `/api` to port 8000.

### Tests (backend)

```bash
cd backend
python -m unittest -v
```

The suite has 10 API tests, each using its own temporary SQLite file. They cover list ordering, validation messages, amount and date edge cases, malformed JSON, update/delete (including a record that no longer exists), every filter (including literal `%` in search and a reversed date range) and the monthly summary (including an empty month and an invalid month).

## What I built and why

### Interface

The goal was something that looks and behaves like a finished product, not a demo form: calm, neutral styling, a clear order of importance on the page, and colour used only where it carries meaning.

- **Layout of a dashboard.** A top bar holds the app name and the main action (**New expense**). Below it is the page title, with a month switcher for the summary. The page then shows the monthly figures first, and the full expense list and the category chart side by side.
- **Four summary tiles.** Total spent (with the change against the previous month, for example "23% more than Oct"), number of expenses, average expense, and top category with its share. The next-month arrow is disabled at the current month, because future months are always empty.
- **Category chart as ranked horizontal bars.** Categories are sorted by amount and each bar shows the amount, the share and the number of expenses as text, so you can compare them at a glance. I chose bars over a pie chart because it's easier to compare lengths than angles. Hovering a row shows a tooltip with the same figures.
- **Colours chosen for meaning and accessibility.** Each category has a fixed colour that is the same everywhere (icon, dot in the table, bar in the chart) and never changes when you filter. The palette was checked with a colour-blindness validator. Every coloured item also has an icon and a text label, so colour is never the only way to tell categories apart. The rest of the interface is neutral grey and black, so the category colours stand out.
- **Add, edit and delete in dialogs.** Adding or editing opens a dialog (the browser's native `<dialog>`), so focus stays inside it, Escape closes it, and clicking the backdrop closes it. Each opening starts with a fresh form. Categories are buttons with icons, so choosing one is a single click. Delete asks for confirmation in its own dialog, with Cancel focused by default so the safe choice is the default.
- **A table that is easy to scan.** Each row has the category icon, the title with its note underneath, a coloured dot with the category name, a readable date (25 Nov 2026), and the amount right-aligned with digits lined up. Below the table is the count and total of what is shown, which is useful once filters are on.
- **Feedback for every action.** A message in the bottom-right corner confirms each add, update and delete, or reports an error. A connection failure shows a banner with a Retry button. Buttons show "Saving…" and "Deleting…" while waiting. While data refreshes, the old figures stay on screen, slightly faded, so the layout doesn't jump.
- **Plain CSS, one icon library.** The design is one stylesheet built on CSS variables, using the system font. The only UI dependency is `lucide-react`, for line icons. The layout adapts to tablet and mobile widths.

### Edge cases handled

The rules are checked in the browser for instant feedback, and enforced again on the server, which is the source of truth.

| Case | What happens |
|------|--------------|
| Blank or whitespace-only title | Trimmed, then rejected: "Title is required." |
| Amount `0`, negative, `abc`, `1e5`, `12.345` | Rejected with a specific message. At most 2 decimals; up to 1,000,000,000 |
| Amount typed with commas (`1,500`) | Accepted and normalised to `1500` |
| Date in the future | Rejected. The date picker also blocks future dates. The server allows one extra day so a browser in a timezone ahead of the server isn't rejected |
| Impossible or extreme dates (`2026-02-30`, year 1800) | Rejected |
| Note longer than 500 characters | Blocked in the form, with a character counter, and rejected by the server |
| Reversed date range (From after To) | The filter shows an inline error and no request is sent. The API also returns `400` |
| Only From or only To set; From equal to To | Works as an open-ended or single-day range |
| `%` or `_` in the title search | Matched literally, not as SQL wildcards |
| Fast typing in the search box | Requests wait 250 ms after you stop typing, and older requests are cancelled, so earlier results can never replace newer ones |
| No expenses at all, versus no matches for the current filters | Different messages. The no-matches message has a "Clear filters" button |
| A month with no spending | "Nothing spent in <month>" instead of a blank chart |
| Editing or deleting an expense that was already deleted (for example, in another tab) | The server returns `404`. The app shows a message and refreshes the list instead of failing silently |
| Malformed JSON or a wrong type sent to the API | `400` with an `errors` object, never a server crash |
| Backend not running | A banner with a Retry button |
| Money totals | Stored as integer paise, so sums are exact (no `0.1 + 0.2` errors) |
| Today's date near midnight | The form uses the local date, not UTC, so it never defaults to yesterday or tomorrow |

## API

| Method | Path | Description |
|--------|------|-------------|
| GET    | `/api/categories` | List of allowed categories |
| GET    | `/api/expenses?category=&from=&to=&q=` | List expenses, sorted by date (newest first); every filter is optional |
| POST   | `/api/expenses` | Create an expense. Body: `{title, amount, category, date, note}` |
| PUT    | `/api/expenses/<id>` | Replace an expense (same body) |
| DELETE | `/api/expenses/<id>` | Delete an expense |
| GET    | `/api/summary?month=YYYY-MM` | Total, count and per-category breakdown for a month (defaults to the current month) |

A validation failure returns `400` with `{"errors": {"field": "message"}}`. FastAPI's default `422` response is flattened into this shape with readable messages, so the form can show each message next to its field. A missing record returns `404`.

## Project structure

```
backend/
  main.py             FastAPI app: pydantic models, validation, routes, serves the frontend build
  db.py               SQLite schema + per-request connection dependency
  test_app.py         API tests (unittest + FastAPI TestClient)
  requirements.txt
frontend/
  index.html
  vite.config.js      build config + /api proxy for the dev server
  src/
    App.jsx           state, data loading (debounced and cancellable), save/delete handlers
    api.js            fetch wrapper with typed errors
    validate.js       client-side rules that mirror the backend's
    format.js         currency, date and month helpers
    categories.js     icon + fixed colour for each category
    styles.css        design tokens (CSS variables) + all styles
    components/
      StatCards.jsx         summary tiles, including the change vs the previous month
      CategoryBreakdown.jsx ranked category bars
      Filters.jsx           search, category and date-range toolbar
      ExpenseTable.jsx      expense table + empty states
      ExpenseDialog.jsx     add/edit form inside a dialog
      ConfirmDialog.jsx     delete confirmation
      Modal.jsx             native <dialog> wrapper
      EmptyState.jsx, Toast.jsx
```

## Stack choices and tradeoffs

- **FastAPI rather than Flask or Django.** Pydantic models declare the validation rules once: title length, amount `> 0` with at most 2 decimals, category as a fixed `Literal`, and real dates. FastAPI enforces them on every request and generates OpenAPI docs at `/docs` for free. Django would be heavy for one table. Flask would mean writing validation and docs by hand.
- **Sync endpoints.** SQLite calls block, so plain `def` endpoints run in FastAPI's threadpool. Async would add complexity with no gain at this scale.
- **Plain `sqlite3` rather than an ORM.** There is one table with simple queries, so parameterised SQL is short and easy to follow, and the standard library is all it needs. An ORM such as SQLAlchemy would pay off with more tables or migrations.
- **Money stored as integer paise (`amount_cents`).** This avoids floating-point rounding errors when summing. The API still sends and receives plain decimal numbers.
- **Dates stored as ISO `YYYY-MM-DD` text.** These strings sort and compare correctly as text, so date-range filters and sorting are simple `>=` / `<=` / `ORDER BY` with an index.
- **Fixed category list in code.** This keeps the data consistent and needs no extra table or UI. The tradeoff is that users can't add their own categories.
- **Validation in both places.** Checking in the browser gives instant feedback; checking on the server keeps the data correct. The cost is that the rules exist twice (`validate.js` and the pydantic model), so they must be changed together.
- **React + Vite, served by FastAPI.** Vite builds the app into static files and FastAPI serves them, so there is one command, one port and no CORS setup. The cost is a rebuild of about 2 seconds on every start. Vite's dev server is still there for hot reload during development.
- **Plain React state rather than a state library or data-fetching library.** The app has one screen. Every change triggers a refetch of the list and the summary, which is simple and always correct at this scale. A small debounce and `AbortController` cover the one real race (search typing).
- **Plain CSS rather than a UI library (Tailwind, MUI, etc.).** It keeps dependencies small and every design decision visible in one file. The only extra package is `lucide-react` for icons. Category tints use CSS `color-mix()`, which needs a modern browser.
- **Native `<dialog>` rather than a modal library.** The browser provides focus trapping, Escape-to-close and the backdrop, so the wrapper is about 40 lines.
- **Previous-month comparison done in the browser.** The browser makes two summary requests (this month and last) instead of a dedicated endpoint, so the API stays small.
- **Single currency (INR).** Formatting lives in one place (`frontend/src/format.js`), so changing the currency is a one-line edit.

## Done vs skipped

**Done**
- Every required feature: add, list sorted by date, edit, delete, monthly summary, and filters by category, date range and title
- A dashboard-style interface: summary tiles with the month-over-month change, ranked category chart, add/edit and delete in dialogs, confirmation messages and an empty state for each case
- Validation in both the browser and the server, with readable messages next to each field
- Edge cases listed in the table above
- Previous/next month navigation for the summary
- Auto-generated API docs (Swagger UI at `/docs`)
- 10 backend API tests

**Skipped (out of scope for a small app)**
- Authentication and multiple users: all data is shared in one local database
- Multi-currency support (excluded by the brief)
- Pagination: the full filtered list loads at once, which is fine for personal-scale data
- Undo for delete (a confirmation dialog is used instead)
- Sorting by columns other than date (the brief asks for date order)
- Frontend tests (the backend rules are tested and the frontend mirrors them)
- Dark mode
- Production deployment setup (Docker, a process manager, turning off auto-reload)
- Custom or user-defined categories, and database migrations
