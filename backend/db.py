import sqlite3

from fastapi import Request

SCHEMA = """
CREATE TABLE IF NOT EXISTS expenses (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    title        TEXT    NOT NULL,
    amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
    category     TEXT    NOT NULL,
    date         TEXT    NOT NULL,
    note         TEXT    NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses (date);
"""


# Create the expenses table and its date index if they don't exist yet.
def init_db(path):
    conn = sqlite3.connect(path)
    conn.executescript(SCHEMA)
    conn.close()


# FastAPI dependency: open a SQLite connection for one request and close it afterwards.
# check_same_thread=False because the dependency and the endpoint may run on different threads.
def get_db(request: Request):
    conn = sqlite3.connect(request.app.state.database, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()
