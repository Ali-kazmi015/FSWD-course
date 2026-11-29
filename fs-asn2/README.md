# FixFlow – Campus Maintenance and Service Dispatch System

**Student Name:** `[YOUR NAME HERE]`  
**Roll Number:** `[YOUR ROLL NUMBER HERE]`  
**Course:** Full Stack Web Development — Assignment 2

---

## 1. Project Objective

FixFlow is a role-based backend REST API built with **NestJS** and **TypeScript** for managing campus maintenance requests, technician assignments, repair workflows, audit history, feedback ratings, and role-specific dashboards using an in-memory storage provider (`FIXFLOW_STORE`).

---

## 2. Technologies Used

- **Node.js:** `v26.13.1`
- **NestJS:** `^11.0.0` (`@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express`, `@nestjs/jwt`, `@nestjs/testing`)
- **Language:** TypeScript (`^5.8.3`)
- **Validation & Transformation:** `class-validator`, `class-transformer`
- **Authentication & Hashing:** JWT (`@nestjs/jwt`), `bcryptjs`
- **Testing:** Jest + Supertest (`ts-jest`)

---

## 3. Project Folder Structure

```text
fs-asn2/
├── .env.example
├── .gitignore
├── jest.config.js
├── nest-cli.json
├── package.json
├── package-lock.json
├── tsconfig.json
├── tsconfig.build.json
├── README.md
├── docs/
│   └── architecture-and-lifecycle.md
├── postman/
│   ├── FixFlow.postman_collection.json
│   └── FixFlow.postman_environment.json
├── evidence/
│   └── test-evidence.md
├── src/
│   ├── app.module.ts
│   ├── app.setup.ts
│   ├── main.ts
│   ├── seed.ts
│   ├── auth/
│   ├── categories/
│   ├── common/
│   │   ├── decorators/
│   │   ├── enums/
│   │   ├── guards/
│   │   ├── interceptors/
│   │   ├── middleware/
│   │   ├── pipes/
│   │   └── utils/
│   ├── reports/
│   ├── requests/
│   ├── storage/
│   └── users/
└── test/
    ├── fake-storage.spec.ts
    └── fixflow.e2e-spec.ts
```

---

## 4. Installation & Configuration

1. Open a terminal inside `fs-asn2`:
   ```powershell
   cd fs-asn2
   npm install
   ```
   *(On Windows PowerShell if `npm.ps1` is blocked by execution policy, use `npm.cmd install`.)*

2. Create your environment file from `.env.example`:
   ```powershell
   Copy-Item .env.example .env
   ```
   Default values in `.env.example`:
   ```env
   PORT=3000
   JWT_SECRET=change-this-demo-secret-key
   JWT_EXPIRES_IN=1h
   ```

---

## 5. Seed, Build, Start & Test Commands

| Action | Command |
| :--- | :--- |
| Build TypeScript to `dist/` | `npm run build` |
| Run reproducible seed verification | `npm run seed` |
| Start compiled production server | `npm start` |
| Start development server | `npm run start:dev` |
| Run full automated Jest + Supertest suite | `npm test` |

> **Windows PowerShell note:** If script execution policy blocks `npm`, replace `npm` with `npm.cmd` (for example `npm.cmd test`).

---

## 6. Demonstration Accounts

All seeded demo accounts use the password **`Campus123`**:

| ID | Role | Name | Email | Supported Categories |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `REQUESTER` | Alice Johnson | `alice@campus.edu` | — |
| 2 | `REQUESTER` | Bob Smith | `bob@campus.edu` | — |
| 3 | `TECHNICIAN` | Usman Tariq | `tech.electric@campus.edu` | Electrical (`1`), Furniture (`4`) |
| 4 | `TECHNICIAN` | Bilal Ahmed | `tech.plumbing@campus.edu` | Plumbing (`2`) |
| 5 | `TECHNICIAN` | Sana Malik | `tech.it@campus.edu` | IT Support (`3`), Electrical (`1`) |
| 6 | `DISPATCHER` | Dr. Nadia Khan | `dispatcher@campus.edu` | — |

Seeded categories: `1` Electrical, `2` Plumbing, `3` IT Support, `4` Furniture.  
Seeded requests: `#1` (`OPEN`), `#2` (`ASSIGNED`), `#3` (`IN_PROGRESS`), `#4` (`CLOSED` with rating `5`).

---

## 7. API Endpoints (`/api` Prefix)

### Authentication
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new `REQUESTER` (returns `201`) |
| `POST` | `/api/auth/login` | Public | Login and receive JWT token (returns `200`) |

### Categories
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/categories` | Authenticated | List all active categories |
| `POST` | `/api/categories` | `DISPATCHER` | Create a new category |
| `PATCH` | `/api/categories/:id` | `DISPATCHER` | Update or deactivate a category |

### Service Requests & Workflow
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/requests` | `REQUESTER` | Create a new `OPEN` request (max 5 active) |
| `GET` | `/api/requests` | Authenticated | Search, filter, and paginate role-scoped requests |
| `GET` | `/api/requests/:id` | Authenticated (scoped) | View request, assignment, feedback, and history |
| `PATCH` | `/api/requests/:id` | Owner `REQUESTER` | Edit own `OPEN` request |
| `POST` | `/api/requests/:id/cancel` | Owner `REQUESTER` | Cancel own `OPEN` request (`CANCELLED`) |
| `POST` | `/api/requests/:id/assign` | `DISPATCHER` | Assign `OPEN` request to eligible technician (`ASSIGNED`) |
| `POST` | `/api/requests/:id/start` | Assigned `TECHNICIAN` | Start work (`IN_PROGRESS`) |
| `POST` | `/api/requests/:id/resolve` | Assigned `TECHNICIAN` | Resolve with 20–1000 char note (`RESOLVED`) |
| `POST` | `/api/requests/:id/close` | Owner `REQUESTER` | Confirm completion (`CLOSED`) |
| `POST` | `/api/requests/:id/reopen` | Owner `REQUESTER` | Reopen `RESOLVED` request with 10–500 char reason (`OPEN`) |
| `POST` | `/api/requests/:id/feedback` | Owner `REQUESTER` | Rate `CLOSED` request (`1–5` + optional comment) |

### Dashboards
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/dashboard` | Authenticated | Role-specific counts, workloads, and technician ratings |

---

## 8. Example Request Payloads & Responses

### Register (`POST /api/auth/register`)
```json
{
  "fullName": "Zainab Raza",
  "email": "zainab@campus.edu",
  "password": "Password1"
}
```
Response (`201 Created`):
```json
{
  "success": true,
  "data": {
    "user": {
      "id": 7,
      "fullName": "Zainab Raza",
      "email": "zainab@campus.edu",
      "role": "REQUESTER",
      "supportedCategoryIds": [],
      "createdAt": "2026-11-29T18:51:59.000Z"
    },
    "accessToken": "<jwt-token>"
  },
  "requestId": "uuid-here"
}
```

### Create Request (`POST /api/requests`)
```json
{
  "title": "Broken AC unit in Room 202",
  "description": "The air conditioning unit is blowing warm air and leaking water.",
  "categoryId": 1,
  "building": "Main Block",
  "room": "202",
  "priority": "HIGH"
}
```

### Assign Technician (`POST /api/requests/1/assign`)
```json
{
  "technicianId": 3
}
```

### Resolve Request (`POST /api/requests/1/resolve`)
```json
{
  "resolutionNote": "Replaced faulty compressor relay and tested cooling."
}
```

### Reopen Request (`POST /api/requests/1/reopen`)
```json
{
  "reason": "Light started flickering again after ten minutes."
}
```

### Submit Feedback (`POST /api/requests/1/feedback`)
```json
{
  "rating": 5,
  "comment": "Fixed quickly and cleanly."
}
```

---

## 9. Role Permissions & Request Workflow

- **REQUESTER:** Create requests (max 5 active; `CLOSED` and `CANCELLED` do not count), view/edit/cancel own `OPEN` requests, close or reopen `RESOLVED` requests, submit one feedback on own `CLOSED` request, view own dashboard.
- **TECHNICIAN:** View assigned requests, start `ASSIGNED` jobs (`IN_PROGRESS`), resolve `IN_PROGRESS` jobs (`RESOLVED`), view own workload dashboard. Max 3 concurrent `ASSIGNED` or `IN_PROGRESS` jobs.
- **DISPATCHER:** Manage categories, view all requests, assign `OPEN` requests to technicians supporting that category, view system-wide dashboard and technician ratings.

```text
          +--------+
          |  OPEN  | <--- Reopen (Owner Requester, clears technician)
          +--------+
           /      \
  Cancel  /        \ Assign (Dispatcher)
  (Owner)/          \
        v            v
+-----------+    +----------+    Start     +-------------+   Resolve   +----------+
| CANCELLED |    | ASSIGNED | -----------> | IN_PROGRESS | ----------> | RESOLVED |
+-----------+    +----------+  (Assigned   +-------------+  (Assigned  +----------+
  (Terminal)                     Tech)                       Tech)          |
                                                                      Close | (Owner)
                                                                            v
                                                                       +--------+
                                                                       | CLOSED |
                                                                       +--------+
                                                                       (Terminal)
```

---

## 10. Storage Reset & Concurrency Behavior

- **In-Memory Reset:** FixFlow stores all users, categories, requests, and feedbacks in memory inside `InMemoryFixFlowStore` (bound to `FIXFLOW_STORE`). **All changes reset back to the initial seed data whenever the server restarts.**
- **Concurrency Safety:** Capacity checks (max 5 active requests per requester, max 3 active jobs per technician) and state transitions run synchronously in single-threaded Node.js without `await` gaps between reading state and updating it. Simultaneous requests cannot interleave and bypass limits.
- **Known Limitations:** No persistent database (intentional per assignment), and single-process memory only (not shared across multiple server instances).
