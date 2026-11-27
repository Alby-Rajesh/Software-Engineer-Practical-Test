import datetime as dt
import os
import tempfile
import unittest

from fastapi.testclient import TestClient

from main import create_app


# API tests; each test runs against its own temporary SQLite file.
class ExpenseApiTest(unittest.TestCase):
    # Create a fresh app and database before each test.
    def setUp(self):
        fd, self.db_path = tempfile.mkstemp(suffix=".db")
        os.close(fd)
        self.client = TestClient(create_app(self.db_path))

    # Delete the temporary database after each test.
    def tearDown(self):
        os.remove(self.db_path)

    # Helper: create an expense with sensible defaults, overriding any given fields.
    def add(self, **overrides):
        data = {"title": "Lunch", "amount": 250.5, "category": "Food", "date": "2026-10-10", "note": ""}
        data.update(overrides)
        return self.client.post("/api/expenses", json=data)

    # Helper: assert a 400 response and return its field errors.
    def errors(self, res):
        self.assertEqual(res.status_code, 400)
        return res.json()["errors"]

    # Created expenses are listed newest date first.
    def test_create_and_list_sorted_by_date(self):
        self.assertEqual(self.add(title="Old", date="2026-01-01").status_code, 201)
        self.add(title="New", date="2026-10-20")
        titles = [e["title"] for e in self.client.get("/api/expenses").json()]
        self.assertEqual(titles, ["New", "Old"])

    # Every invalid field is reported with a readable message.
    def test_validation(self):
        errors = self.errors(self.add(title="  ", amount=-5, category="Nope", date="bad"))
        self.assertEqual(set(errors), {"title", "amount", "category", "date"})
        self.assertIn("Title is required", errors["title"])

    # Zero, too many decimals, too large, text and missing amounts are rejected.
    def test_amount_edge_cases(self):
        for amount in [0, 1.005, 2_000_000_000, "abc", None]:
            self.assertIn("amount", self.errors(self.add(amount=amount)), amount)
        self.assertEqual(self.add(amount="99.90").json()["amount"], 99.9)

    # Future, too-old and impossible dates are rejected.
    def test_date_edge_cases(self):
        future = (dt.date.today() + dt.timedelta(days=5)).isoformat()
        self.assertEqual(self.errors(self.add(date=future))["date"], "Date can't be in the future.")
        self.assertEqual(self.errors(self.add(date="1800-01-01"))["date"], "Date is too far in the past.")
        self.assertIn("date", self.errors(self.add(date="2026-02-30")))

    # Malformed JSON returns a 400, not a server error.
    def test_invalid_json_body(self):
        res = self.client.post("/api/expenses", content="{not json", headers={"Content-Type": "application/json"})
        self.assertIn("form", self.errors(res))

    # Update and delete work, and acting on a deleted expense returns 404.
    def test_update_and_delete(self):
        expense_id = self.add().json()["id"]
        res = self.client.put(f"/api/expenses/{expense_id}",
                              json={"title": "Dinner", "amount": 400, "category": "Food", "date": "2026-10-11"})
        self.assertEqual(res.json()["title"], "Dinner")
        self.assertEqual(self.client.delete(f"/api/expenses/{expense_id}").status_code, 204)
        self.assertEqual(self.client.delete(f"/api/expenses/{expense_id}").status_code, 404)
        res = self.client.put(f"/api/expenses/{expense_id}",
                              json={"title": "X", "amount": 1, "category": "Food", "date": "2026-10-11"})
        self.assertEqual(res.status_code, 404)

    # Category, date-range and title filters, including a literal '%' in search.
    def test_filters(self):
        self.add(title="Bus ticket", category="Transport", date="2026-09-05")
        self.add(title="Groceries 100%", category="Food", date="2026-09-15")
        self.add(title="Taxi", category="Transport", date="2026-10-01")

        # Helper: titles returned for a query string.
        def titles(query):
            return [e["title"] for e in self.client.get(f"/api/expenses?{query}").json()]

        self.assertEqual(titles("category=Transport"), ["Taxi", "Bus ticket"])
        self.assertEqual(titles("from=2026-09-01&to=2026-09-30"), ["Groceries 100%", "Bus ticket"])
        self.assertEqual(titles("from=2026-09-15&to=2026-09-15"), ["Groceries 100%"])
        self.assertEqual(titles("q=BUS"), ["Bus ticket"])
        self.assertEqual(titles("q=%25"), ["Groceries 100%"])  # '%' is matched literally
        self.assertEqual(titles("q=nothing-matches"), [])

    # A 'from' date after the 'to' date is rejected.
    def test_reversed_date_range(self):
        res = self.client.get("/api/expenses?from=2026-10-31&to=2026-10-01")
        self.assertIn("to", self.errors(res))

    # Summary totals and counts only include the requested month.
    def test_monthly_summary(self):
        self.add(amount=100.10, category="Food", date="2026-10-01")
        self.add(amount=50.20, category="Food", date="2026-10-31")
        self.add(amount=30, category="Bills", date="2026-10-15")
        self.add(amount=999, category="Bills", date="2026-09-30")
        res = self.client.get("/api/summary?month=2026-10").json()
        self.assertEqual(res["total"], 180.3)
        self.assertEqual(res["count"], 3)
        self.assertEqual(res["by_category"], [{"category": "Food", "total": 150.3, "count": 2},
                                              {"category": "Bills", "total": 30.0, "count": 1}])

    # An empty month returns zeros; an invalid month format is rejected.
    def test_summary_empty_and_invalid_month(self):
        res = self.client.get("/api/summary?month=2020-01").json()
        self.assertEqual((res["total"], res["count"], res["by_category"]), (0, 0, []))
        self.assertIn("month", self.errors(self.client.get("/api/summary?month=2026-13")))


if __name__ == "__main__":
    unittest.main()
