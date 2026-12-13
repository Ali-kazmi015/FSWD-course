# FixFlow-Simple Test Evidence

## 1. Build Command & Output
```powershell
npm.cmd run build
```
```text
> fixflow-simple@1.0.0 build
> tsc -p tsconfig.build.json

BUILD EXIT: 0
```

---

## 2. Automated Jest + Supertest Output
```powershell
npm.cmd test
```
```text
> fixflow-simple@1.0.0 test
> jest --runInBand

PASS test/fake-storage.spec.ts (7.998 s)
PASS test/feedback-reports.spec.ts
PASS test/requests.spec.ts
PASS test/auth.spec.ts
PASS test/categories.spec.ts
PASS test/middleware-interceptor.spec.ts

Test Suites: 6 passed, 6 total
Tests:       33 passed, 33 total
Snapshots:   0 total
Time:        23.535 s
Ran all test suites.
TEST EXIT: 0
```

---

## 3. Seed Command & Output
```powershell
npm.cmd run seed
```
```text
FixFlow seed data initialized:
- Users: 6
- Categories: 4
- Requests: 4
- Feedbacks: 1

Seeded Categories:
  [1] Electrical (active=true)
  [2] Plumbing (active=true)
  [3] IT Support (active=true)
  [4] Furniture (active=true)

Seeded Accounts (password for all: Campus123):
  [1] REQUESTER | Alice Johnson | alice@campus.edu | categories=[]
  [2] REQUESTER | Bob Smith | bob@campus.edu | categories=[]
  [3] TECHNICIAN | Usman Tariq | tech.electric@campus.edu | categories=[1, 4]
  [4] TECHNICIAN | Bilal Ahmed | tech.plumbing@campus.edu | categories=[2]
  [5] TECHNICIAN | Sana Malik | tech.it@campus.edu | categories=[3, 1]
  [6] DISPATCHER | Dr. Nadia Khan | dispatcher@campus.edu | categories=[]
SEED EXIT: 0
```

---

## 4. Live Server API Verification (`node dist/main.js` on `PORT=3094`)
```text
LIVE GET /api/categories: 200 X-Request-Id: true Count: 4
LIVE UNAUTH GET /api/dashboard: 401 {"message":"Authentication token is missing","error":"Unauthorized","statusCode":401}
LIVE POST /api/auth/login: 200 Role: REQUESTER
LIVE AUTH GET /api/dashboard: 200 TotalRequests: 2
LIVE INVALID POST /api/requests: 400 Error: Bad Request HasSuccessField: false
```

---

## 5. Summary of Tested Critical Workflows
- **`test/fake-storage.spec.ts` (3 tests):** Seeded counts, bcrypt password hashes, unique IDs, `FIXFLOW_STORE` export, and swapping `FIXFLOW_STORE` with `FakeFixFlowStore` on real `CategoriesService` via `AppModule`.
- **`test/middleware-interceptor.spec.ts` (8 tests):** `X-Request-Id` UUID generation/reuse/length validation, `req.path` finish logging without query secrets/tokens/passwords, `{ success: true, data, requestId }` wrapping, HTTP status preservation, no error wrapping, and no double wrapping.
- **`test/auth.spec.ts` (7 tests):** Requester-only registration (`201`), email normalization, case-insensitive duplicate rejection (`409`), bcrypt hashing, role-escalation rejection (`400`), login (`200` / generic `401`), no hash leaks, JWT missing/invalid/expired (`401`), `@Roles()` + `RolesGuard` (`403`), and seeded accounts login.
- **`test/categories.spec.ts` (4 tests):** Public active category listing, dispatcher create/update/deactivate, role guards (`401`/`403`), case-insensitive duplicate rejection (`409`), missing ID (`404`), and strict `PositiveIntPipe` (`400`).
- **`test/requests.spec.ts` (7 tests):** Request creation, initial history, inactive/missing category handling, ownership & role enforcement, 5-active-request & 3-active-job limits including competing `Promise.all` calls, full `OPEN → ASSIGNED → IN_PROGRESS → RESOLVED → CLOSED → OPEN` workflow, invalid transition preservation, search/combined filters/sorting/pagination, and strict query/ID validation.
- **`test/feedback-reports.spec.ts` (4 tests):** Feedback gated on `CLOSED` + ownership + duplicate prevention, rating (1–5) & comment (max 500) validation, final repairing technician attribution after reopen/reassignment, 2-decimal/`null` technician averages, and role-scoped `GET /api/dashboard`.
