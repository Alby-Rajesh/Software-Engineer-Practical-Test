import datetime as dt
import os
import shutil
import sqlite3
import subprocess
import sys
from decimal import Decimal
from pathlib import Path
from typing import Annotated, Literal, get_args

from fastapi import Depends, FastAPI, HTTPException, Query, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, field_validator

from db import get_db, init_db

FRONTEND = Path(__file__).resolve().parent.parent / "frontend"
FRONTEND_DIST = FRONTEND / "dist"

Category = Literal["Food", "Transport", "Shopping", "Bills", "Entertainment", "Health", "Other"]
CATEGORIES = list(get_args(Category))
MAX_AMOUNT = 1_000_000_000
MIN_DATE = dt.date(1900, 1, 1)
Db = Annotated[sqlite3.Connection, Depends(get_db)]

# Human-readable messages instead of pydantic's generic ones.
FIELD_ERRORS = {
    "title": "Title is required (max 100 characters).",
    "amount": f"Amount must be between 0.01 and {MAX_AMOUNT:,} with at most 2 decimals.",
    "category": f"Category must be one of: {', '.join(CATEGORIES)}.",
    "date": "Date must be a valid date (YYYY-MM-DD).",
    "note": "Note can be at most 500 characters.",
    "from": "'From' must be a valid date (YYYY-MM-DD).",
    "to": "'To' must be a valid date (YYYY-MM-DD).",
    "month": "Month must be in YYYY-MM format.",
}


# Request body for creating or updating an expense; pydantic validates every field.
class ExpenseIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    title: str = Field(min_length=1, max_length=100)
    amount: Decimal = Field(gt=0, le=MAX_AMOUNT, decimal_places=2)
    category: Category
    date: dt.date
    note: str = Field(default="", max_length=500)

    # Reject dates before 1900 or in the future.
    @field_validator("date")
    @classmethod
    def date_in_range(cls, value):
        if value < MIN_DATE:
            raise ValueError("Date is too far in the past.")
        # One day of slack so a browser in a timezone ahead of the server isn't rejected.
        if value > dt.date.today() + dt.timedelta(days=1):
            raise ValueError("Date can't be in the future.")
        return value

    # Convert to a database row; money is stored as integer paise to avoid float rounding.
    def to_row(self):
        return (self.title, int(self.amount * 100), self.category, self.date.isoformat(), self.note)


# An expense as returned by the API.
class Expense(BaseModel):
    id: int
    title: str
    amount: float
    category: str
    date: dt.date
    note: str


# One category's total and number of expenses within a month.
class CategoryTotal(BaseModel):
    category: str
    total: float
    count: int


# Monthly summary: overall total, count and per-category breakdown.
class Summary(BaseModel):
    month: str
    total: float
    count: int
    by_category: list[CategoryTotal]


# Convert a database row into an Expense (paise -> rupees).
def to_expense(row):
    data = dict(row)
    data["amount"] = data.pop("amount_cents") / 100
    return Expense(**data)


# Load one expense by id, or raise 404 if it doesn't exist.
def fetch_expense(db, expense_id):
    row = db.execute("SELECT * FROM expenses WHERE id = ?", (expense_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Expense not found")
    return to_expense(row)


# Build the FastAPI app: set up the database, register the routes and serve the frontend.
def create_app(database: str | None = None) -> FastAPI:
    app = FastAPI(title="Expense Tracker API")
    app.state.database = database or os.environ.get(
        "DATABASE", os.path.join(os.path.dirname(os.path.abspath(__file__)), "expenses.db")
    )
    init_db(app.state.database)

    # Turn pydantic validation errors into {"errors": {field: message}} with readable messages.
    @app.exception_handler(RequestValidationError)
    async def validation_error(_request, exc):
        errors = {}
        for err in exc.errors():
            loc = err["loc"]
            field = loc[-1] if len(loc) > 1 and isinstance(loc[-1], str) else "form"
            if err["type"] == "value_error":
                message = str(err["ctx"]["error"])  # our own validator's message
            else:
                message = FIELD_ERRORS.get(field, "Invalid request body.")
            errors.setdefault(field, message)
        return JSONResponse({"errors": errors}, status_code=400)

    # Return the list of allowed categories.
    @app.get("/api/categories")
    def categories() -> list[str]:
        return CATEGORIES

    # List expenses newest first, optionally filtered by category, date range and title.
    @app.get("/api/expenses")
    def list_expenses(
        db: Db,
        category: Category | None = None,
        from_: Annotated[dt.date | None, Query(alias="from")] = None,
        to: dt.date | None = None,
        q: str = "",
    ) -> list[Expense]:
        if from_ and to and from_ > to:
            return JSONResponse({"errors": {"to": "'To' date must be on or after 'From' date."}}, status_code=400)

        sql, args = "SELECT * FROM expenses WHERE 1 = 1", []
        if category:
            sql += " AND category = ?"
            args.append(category)
        if from_:
            sql += " AND date >= ?"
            args.append(from_.isoformat())
        if to:
            sql += " AND date <= ?"
            args.append(to.isoformat())
        if q := q.strip():
            escaped = q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
            sql += " AND title LIKE ? ESCAPE '\\'"
            args.append(f"%{escaped}%")
        sql += " ORDER BY date DESC, id DESC"
        return [to_expense(r) for r in db.execute(sql, args)]

    # Create a new expense.
    @app.post("/api/expenses", status_code=201)
    def create_expense(expense: ExpenseIn, db: Db) -> Expense:
        cur = db.execute(
            "INSERT INTO expenses (title, amount_cents, category, date, note) VALUES (?, ?, ?, ?, ?)",
            expense.to_row(),
        )
        db.commit()
        return fetch_expense(db, cur.lastrowid)

    # Replace an existing expense; 404 if it doesn't exist.
    @app.put("/api/expenses/{expense_id}")
    def update_expense(expense_id: int, expense: ExpenseIn, db: Db) -> Expense:
        cur = db.execute(
            "UPDATE expenses SET title = ?, amount_cents = ?, category = ?, date = ?, note = ? WHERE id = ?",
            (*expense.to_row(), expense_id),
        )
        db.commit()
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Expense not found")
        return fetch_expense(db, expense_id)

    # Delete an expense; 404 if it doesn't exist.
    @app.delete("/api/expenses/{expense_id}", status_code=204)
    def delete_expense(expense_id: int, db: Db):
        cur = db.execute("DELETE FROM expenses WHERE id = ?", (expense_id,))
        db.commit()
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Expense not found")
        return Response(status_code=204)

    # Total, count and per-category breakdown for a month (defaults to the current month).
    @app.get("/api/summary")
    def summary(
        db: Db,
        month: Annotated[str | None, Query(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")] = None,
    ) -> Summary:
        month = month or dt.date.today().strftime("%Y-%m")
        rows = db.execute(
            "SELECT category, SUM(amount_cents) AS cents, COUNT(*) AS n FROM expenses "
            "WHERE substr(date, 1, 7) = ? GROUP BY category ORDER BY cents DESC",
            (month,),
        ).fetchall()
        return Summary(
            month=month,
            total=sum(r["cents"] for r in rows) / 100,
            count=sum(r["n"] for r in rows),
            by_category=[
                CategoryTotal(category=r["category"], total=r["cents"] / 100, count=r["n"]) for r in rows
            ],
        )

    # Serve the built React app at "/" (registered last so /api and /docs win).
    if FRONTEND_DIST.is_dir():
        app.mount("/", StaticFiles(directory=FRONTEND_DIST, html=True), name="frontend")
    else:
        # Without a frontend build, send visitors to the API docs instead.
        @app.get("/", include_in_schema=False)
        def root():
            return RedirectResponse("/docs")

    return app


# Install frontend packages (first run only) and build the React app into frontend/dist.
def build_frontend():
    npm = shutil.which("npm")
    if not npm:
        if FRONTEND_DIST.is_dir():
            print("npm not found - serving the existing frontend build.")
            return
        sys.exit("npm not found. Install Node.js 18+ and reopen the terminal (see README).")
    if not (FRONTEND / "node_modules").is_dir():
        subprocess.run([npm, "install"], cwd=FRONTEND, check=True)
    subprocess.run([npm, "run", "build"], cwd=FRONTEND, check=True)


# Entry point: build the frontend, then start the server on port 8000 with auto-reload.
if __name__ == "__main__":
    import uvicorn

    build_frontend()
    print("\n  App running at http://127.0.0.1:8000\n")
    uvicorn.run("main:create_app", factory=True, host="127.0.0.1", port=8000, reload=True)
