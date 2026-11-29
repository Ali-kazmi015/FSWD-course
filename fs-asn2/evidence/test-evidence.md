# FixFlow Automated & Live Test Evidence

## 1. Build & Jest / Supertest Execution Output

Executed inside `d:\university\FSWD-course\fs-asn2`:

```text
> fixflow-campus-maintenance@1.0.0 build
> tsc -p tsconfig.build.json

> fixflow-campus-maintenance@1.0.0 test
> jest --runInBand

PASS test/fixflow.e2e-spec.ts (5.493 s)
PASS test/fake-storage.spec.ts

Test Suites: 2 passed, 2 total
Tests:       11 passed, 11 total
Snapshots:   0 total
Time:        6.148 s, estimated 7 s
Ran all test suites.
```

---

## 2. Live Server Lifecycle Verification Output (`POST /api/requests`)

Executed against compiled `node dist/main.js` on `PORT=3096`:

### Case A — Authentication Failure (`401`)
```text
LIVE 401 STATUS: 401 X-Request-Id: 252ed7df-9313-42f3-9997-f0a67fe87bb0
LIVE 401 BODY: {"message":"Authentication token is missing","error":"Unauthorized","statusCode":401}
```
Server Logs:
```text
[HTTP] [1. Middleware] RequestLoggerMiddleware assigned requestId=252ed7df-9313-42f3-9997-f0a67fe87bb0 for POST /api/requests
[Lifecycle] [2. Guard] JwtAuthGuard checking JWT on POST /api/requests
[Lifecycle] [2. Guard] JwtAuthGuard rejected: missing Bearer token (401)
[HTTP] POST /api/requests 401 3ms [requestId=252ed7df-9313-42f3-9997-f0a67fe87bb0]
```

### Case B — Validation Failure (`400`)
```text
LIVE 400 STATUS: 400 X-Request-Id: ccdd454f-05e0-43da-b35a-3605fd8288f0
LIVE 400 BODY: {"message":["title must be longer than or equal to 5 characters", ...],"error":"Bad Request","statusCode":400}
```
Server Logs:
```text
[HTTP] [1. Middleware] RequestLoggerMiddleware assigned requestId=ccdd454f-05e0-43da-b35a-3605fd8288f0 for POST /api/requests
[Lifecycle] [2. Guard] JwtAuthGuard checking JWT on POST /api/requests
[Lifecycle] [2. Guard] RolesGuard checking required roles [REQUESTER]
[Lifecycle] [3. Interceptor - Before] Entering ResponseInterceptor
[Lifecycle] [6. Interceptor - Error] Passing error through without wrapping: Bad Request Exception
[HTTP] POST /api/requests 400 3ms [requestId=ccdd454f-05e0-43da-b35a-3605fd8288f0]
```

### Case C — Successful Request (`201`)
```text
LIVE 201 STATUS: 201 X-Request-Id: 498e0dc5-4564-4a45-bf48-833a4d2e3ba1
LIVE 201 BODY: {"success":true,"data":{...,"id":5,"status":"OPEN",...},"requestId":"498e0dc5-4564-4a45-bf48-833a4d2e3ba1"}
```
Server Logs:
```text
[HTTP] [1. Middleware] RequestLoggerMiddleware assigned requestId=498e0dc5-4564-4a45-bf48-833a4d2e3ba1 for POST /api/requests
[Lifecycle] [2. Guard] JwtAuthGuard checking JWT on POST /api/requests
[Lifecycle] [2. Guard] RolesGuard checking required roles [REQUESTER]
[Lifecycle] [3. Interceptor - Before] Entering ResponseInterceptor
[Lifecycle] [5. Controller] RequestsController.create executing after ValidationPipe
[Lifecycle] [6. Interceptor - After] Wrapping successful response
[HTTP] POST /api/requests 201 3ms [requestId=498e0dc5-4564-4a45-bf48-833a4d2e3ba1]
```

---

## 3. Acceptance Scenarios Coverage Matrix (38 / 38 Passed)

| # | Scenario | Test File & Spec | Result |
| :-: | :--- | :--- | :---: |
| 1 | Successful registration & login | `fixflow.e2e-spec.ts` (`1-4`) | PASS |
| 2 | Duplicate email rejection (`409`) | `fixflow.e2e-spec.ts` (`1-4`) | PASS |
| 3 | Incorrect password rejection (`401`) | `fixflow.e2e-spec.ts` (`1-4`) | PASS |
| 4 | Role escalation rejection (`400`) | `fixflow.e2e-spec.ts` (`1-4`) | PASS |
| 5 | Missing, invalid, and expired tokens (`401`) | `fixflow.e2e-spec.ts` (`5`) | PASS |
| 6 | Unauthorized cross-role operations (`403`) | `fixflow.e2e-spec.ts` (`6-7`) | PASS |
| 7 | Request ownership restrictions (`403`) | `fixflow.e2e-spec.ts` (`6-7`) | PASS |
| 8 | Complete `OPEN -> ASSIGNED -> IN_PROGRESS -> RESOLVED -> CLOSED` | `fixflow.e2e-spec.ts` (`8-10`) | PASS |
| 9 | Feedback submission (`201`) | `fixflow.e2e-spec.ts` (`8-10`) | PASS |
| 10 | Dashboard counts (all 3 roles) | `fixflow.e2e-spec.ts` (`8-10`) | PASS |
| 11 | Invalid request description (`400`) | `fixflow.e2e-spec.ts` (`11-15`) | PASS |
| 12 | Unknown / prohibited body fields (`400`) | `fixflow.e2e-spec.ts` (`11-15`) | PASS |
| 13 | Malformed route IDs (`400`) | `fixflow.e2e-spec.ts` (`11-15`) | PASS |
| 14 | Invalid enum values (`400`) | `fixflow.e2e-spec.ts` (`11-15`) | PASS |
| 15 | Invalid pagination (`400`) | `fixflow.e2e-spec.ts` (`11-15`) | PASS |
| 16 | Sixth active request rejection (`409`) | `fixflow.e2e-spec.ts` (`16-21`) | PASS |
| 17 | Fourth concurrent technician job rejection (`409`) | `fixflow.e2e-spec.ts` (`16-21`) | PASS |
| 18 | Unsupported category assignment (`409`) | `fixflow.e2e-spec.ts` (`16-21`) | PASS |
| 19 | Resolve before starting rejection (`409`) | `fixflow.e2e-spec.ts` (`16-21`) | PASS |
| 20 | Unassigned technician rejection (`403`) | `fixflow.e2e-spec.ts` (`16-21`) | PASS |
| 21 | Edit & cancel after assignment rejection (`409`) | `fixflow.e2e-spec.ts` (`16-21`) | PASS |
| 22 | Reopening with reason (`200`) | `fixflow.e2e-spec.ts` (`22-28`) | PASS |
| 23 | Assignment cleared after reopening | `fixflow.e2e-spec.ts` (`22-28`) | PASS |
| 24 | Chronological history retention | `fixflow.e2e-spec.ts` (`22-28`) | PASS |
| 25 | Reopen limit rejection (`409`) | `fixflow.e2e-spec.ts` (`22-28`) | PASS |
| 26 | Early feedback rejection (`409`) | `fixflow.e2e-spec.ts` (`22-28`) | PASS |
| 27 | Duplicate feedback rejection (`409`) | `fixflow.e2e-spec.ts` (`22-28`) | PASS |
| 28 | Average rating (2 decimals / `null`) & final technician attribution | `fixflow.e2e-spec.ts` (`22-28`) | PASS |
| 29 | Combined search, filters, and pagination | `fixflow.e2e-spec.ts` (`29-32`) | PASS |
| 30 | User-specific request scoping | `fixflow.e2e-spec.ts` (`29-32`) | PASS |
| 31 | Category deactivation & historical preservation | `fixflow.e2e-spec.ts` (`29-32`) | PASS |
| 32 | Seed data reset | `fixflow.e2e-spec.ts` (`29-32`) | PASS |
| 33 | `X-Request-Id` header | `fixflow.e2e-spec.ts` (`33-35`) | PASS |
| 34 | Successful response wrapping (`{ success: true, data, requestId }`) | `fixflow.e2e-spec.ts` (`33-35`) | PASS |
| 35 | Middleware logs for `201`, `401`, `400` without secrets | `fixflow.e2e-spec.ts` (`33-35`) | PASS |
| 36 | Fake storage provider replacement (`FIXFLOW_STORE`) | `fake-storage.spec.ts` | PASS |
| 37 | Competing `Promise.all` requests near capacity limits | `fixflow.e2e-spec.ts` (`37-38`) | PASS |
| 38 | Failed operations leave data/history unmodified | `fixflow.e2e-spec.ts` (`37-38`) | PASS |
