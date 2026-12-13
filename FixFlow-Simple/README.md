# FixFlow-Simple — Campus Maintenance & Service Dispatch System

A beginner-friendly **NestJS + TypeScript** backend REST API for managing campus maintenance complaints, technician dispatch, repair workflows, audit history, ratings, and role-based dashboards using **in-memory storage** (`FIXFLOW_STORE`).

---

## 1. Key Features

- **3 User Roles:** `REQUESTER`, `TECHNICIAN`, and `DISPATCHER` with JWT authentication and `@Roles()` + `RolesGuard`.
- **Category Management:** Active category listing (`GET /api/categories`) plus Dispatcher creation, update, and soft-deactivation (`PATCH /api/categories/:id/deactivate`).
- **Maintenance Requests & Limits:** Max **5 active requests** per requester (`OPEN`, `ASSIGNED`, `IN_PROGRESS`), max **3 concurrent active jobs** per technician (`ASSIGNED`, `IN_PROGRESS`), synchronous capacity checks, and full chronological `statusHistory`.
- **Strict Workflow Transitions:** `OPEN → ASSIGNED → IN_PROGRESS → RESOLVED → CLOSED`, `OPEN → CANCELLED`, and `CLOSED → OPEN` (reopen clears technician assignment and requires a reason).
- **Search, Filters & Pagination:** Role-scoped `GET /api/requests` supporting title search, `categoryId`, `status`, `priority`, newest-first sorting with ID tie-breaker, and `page`/`limit` (max 50).
- **Feedback & Dashboards:** One-time 1–5 star feedback on `CLOSED` requests attributed to the **final resolving technician**, plus role-specific `GET /api/dashboard` reports.
- **Request ID Middleware & Response Interceptor:** Attaches `X-Request-Id`, logs finished requests safely without secrets, and wraps successful responses as `{ success: true, data, requestId }`.

---

## 2. Requirements & Installation

- **Node.js:** `v26.13.1` (compatible with Node 18+)
- **NestJS:** `^11.0.0`

Install dependencies inside `FixFlow-Simple`:
```powershell
cd d:\university\FSWD-course\FixFlow-Simple
npm.cmd install
```
*(In Windows PowerShell, use `npm.cmd` if `npm.ps1` is blocked by execution policy.)*

---

## 3. Environment Setup

Create `.env` from `.env.example`:
```powershell
Copy-Item .env.example .env
```
Example `.env.example` values:
```env
PORT=3000
JWT_SECRET=replace-with-your-secret-key
JWT_EXPIRES_IN=1h
```
*(Note: The server fails clearly if `JWT_SECRET` is missing—there is no hardcoded fallback secret.)*

---

## 4. Build, Seed, Start & Test Commands

| Action | PowerShell Command |
| :--- | :--- |
| Build TypeScript to `dist/` | `npm.cmd run build` |
| Run standalone seed check | `npm.cmd run seed` |
| Start compiled server | `npm.cmd start` |
| Start dev server (ts-node) | `npm.cmd run start:dev` |
| Run all Jest + Supertest suites | `npm.cmd test` |

---

## 5. Seeded Demo Accounts & Categories

All seeded accounts share the demo password **`Campus123`**:

| ID | Role | Name | Email | Supported Categories |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `REQUESTER` | Alice Johnson | `alice@campus.edu` | — |
| 2 | `REQUESTER` | Bob Smith | `bob@campus.edu` | — |
| 3 | `TECHNICIAN` | Usman Tariq | `tech.electric@campus.edu` | `[1, 4]` (Electrical, Furniture) |
| 4 | `TECHNICIAN` | Bilal Ahmed | `tech.plumbing@campus.edu` | `[2]` (Plumbing) |
| 5 | `TECHNICIAN` | Sana Malik | `tech.it@campus.edu` | `[3, 1]` (IT Support, Electrical) |
| 6 | `DISPATCHER` | Dr. Nadia Khan | `dispatcher@campus.edu` | — |

Seeded categories: `[1] Electrical`, `[2] Plumbing`, `[3] IT Support`, `[4] Furniture`.  
Seeded requests: `#1 OPEN`, `#2 ASSIGNED`, `#3 IN_PROGRESS`, `#4 CLOSED` (with 1 seeded 5-star feedback for Usman `#3`).

---

## 6. Main API Routes (`/api` Prefix)

| Method | Route | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new `REQUESTER` (`201`) |
| `POST` | `/api/auth/login` | Public | Login and get JWT (`200`) |
| `GET` | `/api/categories` | Public | List active categories (`200`) |
| `POST` | `/api/categories` | `DISPATCHER` | Create category (`201`) |
| `PATCH` | `/api/categories/:id` | `DISPATCHER` | Update category (`200`) |
| `PATCH` | `/api/categories/:id/deactivate` | `DISPATCHER` | Deactivate category (`200`) |
| `POST` | `/api/requests` | `REQUESTER` | Create request (`201`) |
| `GET` | `/api/requests` | Authenticated | Search, filter, paginate role-scoped requests (`200`) |
| `GET` | `/api/requests/:id` | Scoped Owner/Tech/Disp | View details & `statusHistory` (`200`) |
| `PATCH` | `/api/requests/:id` | Owner (`OPEN` only) | Edit request (`200`) |
| `PATCH` | `/api/requests/:id/cancel` | Owner (`OPEN` only) | Cancel request (`200`) |
| `PATCH` | `/api/requests/:id/assign` | `DISPATCHER` | Assign eligible technician (`200`) |
| `PATCH` | `/api/requests/:id/start` | Assigned `TECHNICIAN` | Start job (`200`) |
| `PATCH` | `/api/requests/:id/resolve` | Assigned `TECHNICIAN` | Resolve job with 20–1000 char note (`200`) |
| `PATCH` | `/api/requests/:id/close` | Owner (`RESOLVED` only) | Confirm completion (`200`) |
| `PATCH` | `/api/requests/:id/reopen` | Owner (`CLOSED` only) | Reopen with 10–500 char reason (`200`) |
| `POST` | `/api/requests/:id/feedback` | Owner (`CLOSED` only) | Submit 1–5★ rating & optional comment (`201`) |
| `GET` | `/api/dashboard` | Authenticated | Role-specific dashboard (`200`) |

### Example Payloads
- **Login (`POST /api/auth/login`):**
  ```json
  { "email": "alice@campus.edu", "password": "Campus123" }
  ```
- **Create Request (`POST /api/requests`):**
  ```json
  {
    "title": "Broken ceiling fan in Room 202",
    "description": "The ceiling fan spins very slowly and makes loud rattling noises.",
    "categoryId": 1,
    "building": "CS Block",
    "room": "202",
    "priority": "HIGH"
  }
  ```
- **Assign Technician (`PATCH /api/requests/1/assign`):** `{ "technicianId": 3 }`
- **Resolve (`PATCH /api/requests/1/resolve`):** `{ "resolutionNote": "Replaced defective ballast and verified steady light." }`
- **Reopen (`PATCH /api/requests/1/reopen`):** `{ "reason": "Light started flickering again after ten minutes." }`
- **Feedback (`POST /api/requests/1/feedback`):** `{ "rating": 5, "comment": "Fixed quickly." }`

---

## 7. Important Limitations

- **In-Memory Data Resets on Restart:** All users, categories, requests, and feedbacks live inside JavaScript arrays in `InMemoryFixFlowStore`. Stopping and restarting the server resets all data back to the initial seed state.
- **Single-Process Only:** Designed for single-process Node.js execution without an external database.
