# Lab 11 — ShopEasy E-Commerce Store (React + NestJS + PostgreSQL)

This project keeps the exact same **NestJS + TypeORM + PostgreSQL** backend from Lab 10 and replaces the plain HTML/CSS/JS frontend with a simple **React (Vite) + Bootstrap 5** frontend inside `client/`.

## Prerequisites

- Node.js & npm
- PostgreSQL database `shopeasy` running locally (configured in `.env`)

## 1. Environment Setup

Copy `.env.example` to `.env` if you do not already have `.env`, and set your PostgreSQL password:

```powershell
Copy-Item .env.example .env
```

## 2. Install Dependencies

Install backend and React frontend packages:

```powershell
cd d:\university\FSWD-course\lab11
npm.cmd install
npm.cmd --prefix client install
```

## 3. Build & Run (Single Server on Port 3000)

Build both the React app (`client/dist/`) and the NestJS backend (`dist/`), then start the server:

```powershell
npm.cmd run build
npm.cmd start
```

Open **http://localhost:3000** in your browser. NestJS serves both the React app and the `/api/*` backend endpoints from the same server.

## 4. Development Mode (Optional — Two Terminals)

If you want hot-reload while editing React components:

- Terminal 1 (Backend API): `npm.cmd start` (runs on `http://localhost:3000`)
- Terminal 2 (React Vite Dev Server): `npm.cmd run dev:client` (runs on `http://localhost:5173` and proxies `/api` requests to port `3000`)

## Features Implemented (React Components)

- `Navbar` — navigation links, live cart count badge, Login/Signup or logged-in user + Logout
- `Hero` — store welcome banner with Shop Now button
- `ProductList` — loads products from PostgreSQL via `GET /api/products` and adds to cart (`POST /api/cart`)
- `Reviews` — loads customer reviews from `GET /api/reviews`
- `Cart` — view cart items, update quantity (`PUT /api/cart/:id`), remove item (`DELETE /api/cart/:id`), clear cart (`DELETE /api/cart`)
- `Checkout` — pre-fills user details if logged in, shows order summary, submits `POST /api/checkout`
- `Login` & `Signup` — authentication via `POST /api/login` and `POST /api/signup`
