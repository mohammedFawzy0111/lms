# Profile list pages with a large database

- STATUS: CLOSED
- PRIORITY: 45
- TAGS: performance

The target machine is old (2 GB RAM, Intel G31). Nothing has been measured beyond the 10 demo patients.

1. Add a bulk mode to devseed.rs (e.g. env LMS_SEED=big): 5,000 patients, 15,000 requests, results and invoices for part of them.
2. Measure Patients, Requests, Billing, Results and the Dashboard on that data: time to first render, typing in search, scrolling.
3. Likely fixes: pagination or infinite scroll for Patients/Requests/Billing (patients has OFFSET paging in the backend already, the UI does not use it), `LIKE '%x%'` searches cannot use indexes (prefix search or the search index), an index on created_at / patients(created_at), fewer rows per page, memoised table rows, cheaper CSS (blur, shadows, animations) on WebKitGTK.
4. Note the numbers before and after in the task.

## Results (Dec 2026)

Setup: `LMS_SEED=big` (new, debug builds) seeds 5,000 patients, 15,000 requests, ~48,000 results, 6,000 invoices
through the real create/save functions. Backend timings are the real `cmd_*` functions in a release build on a
fast machine, median of 7; 

| What | Before | After |
|---|---|---|
| **App start-up (search index rebuild)** | **73 s** | **0.4 s** |
| Patients list, offset 4000 | 9.8 ms | 1.2 ms |
| Requests, status filter | 23 ms | 1.6 ms |
| Invoices list | 21 ms | 1.9 ms |
| Invoices, status filter | 12.7 ms | 1.6 ms |
| Requests search (no hits) | 19-32 ms | 6-8 ms |
| Dashboard | 28 ms | 17 ms (all seed data is "today", worst case) |
| Page open to 100 rows (Chromium, 1x CPU) | 300-317 ms | 58-80 ms |
| Page open to 100 rows (Chromium, 6x CPU) | 450-580 ms | 285-435 ms |

What was wrong:
1. `search::rebuild` ran on every start and called `clear()` per row. `ref_id` is UNINDEXED in the FTS table, so each
   `DELETE ... WHERE kind=? AND ref_id=?` scanned the whole index: quadratic start-up. Now one transaction and three
   set-based INSERT...SELECT statements (index contents verified identical).
2. No indexes for the newest-first lists and the dashboard counts, and `date(col) = date('now')` defeated any index.
   Migration `0002_perf_indexes.sql`; the dashboard now compares the bare column against the local day/month bounds
   converted to UTC (checked equal to the old query in 5 time zones).
3. Request/invoice search ran `norm_ar()` once per request row; now once per patient.
4. Every list page waited 200-250 ms (the search debounce) before its first load. First load is now immediate.
5. Lists were capped at 100 rows with no way to see more. Added a "show more" button (Patients, Requests, Billing).

Still open / not measured:
- WebKitGTK paint cost (the modal `backdrop-filter: blur(4px)`, the Login orbs `filter: blur(90px)`) cannot be
  measured without that GPU; try removing them on the G31 machine and see if it feels different.
- Each patient/request/invoice write still scans the FTS table once (`clear()`), ~3 ms here. Fix together with task 35.
- Global search for a prefix like `P-00` takes ~40 ms (FTS ranks every match).
- Rendering 100 rows is ~300 ms at 6x CPU; memoising table rows is the next step if it still feels slow.
