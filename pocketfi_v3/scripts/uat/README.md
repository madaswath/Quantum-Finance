# UAT validation runner

`run_uat_validation.py` links the execution-ready UAT case IDs to executable
regression suites and produces an evidence report. It is intentionally
conservative: a passing suite is evidence, not an automatic UAT pass; visual,
provider-backed, recovery, alerting and release-governance checks remain manual
until precise automation exists.

From `pocketfi_v3`:

```bash
python scripts/uat/run_uat_validation.py --dry-run
python scripts/uat/run_uat_validation.py --execute --suite backend
E2E_BASE_URL=http://127.0.0.1:4173 python scripts/uat/run_uat_validation.py --execute --suite public-e2e
```

For the authenticated browser suite also set `E2E_API_URL`,
`E2E_CLERK_TEST_EMAIL`, and `E2E_CLERK_TEST_PASSWORD`. The runner writes a JSON
record plus a Markdown traceability report to `docs/launch/uat-results/` by
default. Attach the report and individual suite logs to the relevant GitHub
Project item; do not update an item to `Passed` without confirming its expected
result and evidence.

To grow automation safely, add a narrow suite or a specific test-ID mapping in
`run_uat_validation.py`. Avoid mapping an entire UI module to a build command
unless the command actually asserts its behavior.
