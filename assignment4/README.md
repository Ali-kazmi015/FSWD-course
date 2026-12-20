# FixFlow — Assignment 4 (Full-Stack React + NestJS + PostgreSQL)

A simple, beginner-friendly full-stack version of **FixFlow (Campus Maintenance and Service Dispatch System)** combining:
- **Backend:** NestJS 11 + TypeORM + PostgreSQL (`FixFlowDB`) inside `src/`
- **Frontend:** React 19 (Vite) + React Router + Context API + Bootstrap 5 inside `client/`

---

## 1. Quick Start (Two Terminals)

### Install dependencies (first time only)
```powershell
cd d:\university\FSWD-course\assignment4
npm.cmd install
npm.cmd --prefix client install
```

### Terminal 1 — Start NestJS + PostgreSQL Backend (`http://localhost:3000/api`)
```powershell
cd d:\university\FSWD-course\assignment4
npm.cmd run build
npm.cmd start
```

### Terminal 2 — Start React Frontend (`http://localhost:5173`)
```powershell
cd d:\university\FSWD-course\assignment4
npm.cmd run dev:client
```

Open **http://localhost:5173** in your browser.  
Vite automatically proxies `/api/*` requests to `http://localhost:3000/api/*`.

---

## 2. Demo Accounts (Password for all: `Campus123`)

| Role | Name | Email | Supported Categories |
|---|---|---|---|
| `REQUESTER` | Alice Johnson | `alice@campus.edu` | — |
| `REQUESTER` | Bob Smith | `bob@campus.edu` | — |
| `TECHNICIAN` | Usman Tariq | `tech.electric@campus.edu` | Electrical (1), Furniture (4) |
| `TECHNICIAN` | Bilal Ahmed | `tech.plumbing@campus.edu` | Plumbing (2) |
| `TECHNICIAN` | Sana Malik | `tech.it@campus.edu` | IT Support (3), Electrical (1) |
| `DISPATCHER` | Dr. Nadia Khan | `dispatcher@campus.edu` | — |

*(The Login page also has **Quick Fill** buttons for Alice, Usman, and Dr. Nadia.)*

---

## 3. Simple Viva Guide to the React Frontend (`client/src/`)

| File | Concept Shown | What It Does |
|---|---|---|
| `src/api.js` | Frontend-Backend Connectivity | Sends `fetch('/api/...')`, attaches `Authorization: Bearer <token>`, unwraps `{ success, data, requestId }` |
| `src/context/AuthContext.jsx` | Global State Management | React Context storing `user` & `token` in `useState` + `localStorage`; provides `login`, `register`, `logout` via `useAuth()` |
| `src/App.jsx` | React Router Routing | Maps URLs (`/login`, `/register`, `/dashboard`, `/requests`, `/requests/new`, `/requests/:id`, `/categories`) |
| `src/components/Navbar.jsx` | Role-Aware Component | Shows navigation links based on `user.role` and triggers `logout()` |
| `src/components/ProtectedRoute.jsx` | Route Protection | Redirects guests to `/login` and blocks unauthorized roles |
| `src/pages/LoginPage.jsx` | Controlled Form | Calls `useAuth().login()` and navigates to `/dashboard` |
| `src/pages/RegisterPage.jsx` | Controlled Form | Calls `useAuth().register()` (creates a `REQUESTER`) |
| `src/pages/DashboardPage.jsx` | Data Fetching (`useEffect`) | Calls `GET /api/dashboard` and renders role-specific cards/tables |
| `src/pages/RequestsPage.jsx` | Filters & Pagination State | Search, category, status, priority filters + Prev/Next pages |
| `src/pages/CreateRequestPage.jsx` | Form Submission | Loads active categories and submits `POST /api/requests` |
| `src/pages/RequestDetailPage.jsx` | Dynamic Route (`:id`) & Workflow | Reads `:id` via `useParams()`, displays history, and shows Edit/Cancel/Assign/Start/Resolve/Close/Feedback/Reopen forms based on role & status |
| `src/pages/CategoriesPage.jsx` | Dispatcher CRUD | Create, edit, and deactivate categories |

---

## 4. Useful Commands

- `npm.cmd run build` — Build NestJS backend (`dist/`)
- `npm.cmd run build:client` — Build React frontend (`client/dist/`)
- `npm.cmd test` — Run backend Jest tests against `FixFlowDB_test`
- `npm.cmd run migration:run` — Run TypeORM migrations on `FixFlowDB`
- `npm.cmd run seed` — Idempotently seed `FixFlowDB`
