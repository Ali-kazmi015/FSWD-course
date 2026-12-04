# Lab 10 — ShopEasy E-Commerce Store (NestJS + PostgreSQL + TypeORM)

This lab upgrades the **Lab 9** NestJS e-commerce store by replacing `data.json` with a real **PostgreSQL** database using **TypeORM**, while keeping the complete NestJS request lifecycle (**Middleware → Guard → Interceptor → Pipe → Controller/Service → Exception Filter**) and the Bootstrap 5 frontend.

---

## 1. PostgreSQL Tables Created Automatically

With `synchronize: true` in `src/app.module.ts`, TypeORM automatically creates these 5 tables in PostgreSQL when the server starts:

| Table | Entity File | Description |
| :--- | :--- | :--- |
| `users` | `src/auth/user.entity.ts` | Registered user accounts (`id`, `name`, `email`, `password`) |
| `products` | `src/products/product.entity.ts` | Product catalog (auto-seeded with 6 products if empty) |
| `reviews` | `src/reviews/review.entity.ts` | Customer reviews (auto-seeded with 3 reviews if empty) |
| `cart_items` | `src/cart/cart-item.entity.ts` | Persistent shopping cart items |
| `orders` | `src/orders/order.entity.ts` | Placed orders with JSONB `items`, `total`, and `createdAt` |

---

## 2. Setup Instructions

1. **Create the `shopeasy` database in PostgreSQL** (using **pgAdmin 4** or `psql`):
   ```powershell
   & "D:\pstgresql\bin\psql.exe" -U postgres -c "CREATE DATABASE shopeasy;"
   ```
   *(Enter the `postgres` password you set during PostgreSQL installation.)*

2. **Create `.env` from `.env.example`:**
   ```powershell
   cd d:\university\FSWD-course\lab10
   Copy-Item .env.example .env
   ```
   Open `.env` and replace `your_postgres_password` with your actual `postgres` password.

3. **Install dependencies, build, and start:**
   ```powershell
   npm.cmd install
   npm.cmd start
   ```
   Then open `http://localhost:3000` in your browser.

