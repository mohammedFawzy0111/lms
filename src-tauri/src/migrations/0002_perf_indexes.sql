-- Task 45: indexes for the list pages and the dashboard on large databases.
-- Plain IF NOT EXISTS so it is harmless on any database, fresh or old.

-- Newest-first lists and "created today / this month" counts.
CREATE INDEX IF NOT EXISTS idx_patients_created ON patients (created_at);
CREATE INDEX IF NOT EXISTS idx_invoices_created ON invoices (created_at);
CREATE INDEX IF NOT EXISTS idx_payments_paid    ON payments (paid_at);
CREATE INDEX IF NOT EXISTS idx_results_updated  ON results (updated_at);

-- Status filter + newest first, with no temporary sort. These replace the
-- single-column status indexes (a composite index also serves status = ? alone).
CREATE INDEX IF NOT EXISTS idx_requests_status_date   ON lab_requests (status, request_date);
CREATE INDEX IF NOT EXISTS idx_invoices_status_created ON invoices (status, created_at);
DROP INDEX IF EXISTS idx_requests_status;
DROP INDEX IF EXISTS idx_invoices_status;

-- Dashboard "pending investigations": only the open items are indexed, which is a
-- small slice of the table. The query must repeat this exact WHERE to use it.
CREATE INDEX IF NOT EXISTS idx_items_open ON lab_request_items (status)
  WHERE status NOT IN ('completed', 'delivered', 'cancelled');
