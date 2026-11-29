# FixFlow Architecture and Request Lifecycle Report

## 1. Module Architecture & Dependency Injection

FixFlow is structured around six NestJS feature modules:

- **`StorageModule` (`@Global()`)**: Defines the `FIXFLOW_STORE` injection token and binds it to `InMemoryFixFlowStore` (which implements the typed `FixFlowStore` interface).
- **`UsersModule`**: Wraps user lookups and requester creation while stripping `passwordHash` via `toSafeUser()`.
- **`AuthModule`**: Handles registration (`REQUESTER` only), email normalization, `bcryptjs` password hashing, and JWT signing.
- **`CategoriesModule`**: Lists active categories for authenticated users and lets `DISPATCHER` users create, update, or deactivate categories.
- **`RequestsModule`**: Manages request creation, role-scoped search/filtering/pagination, status transitions, audit history, and feedback.
- **`ReportsModule`**: Aggregates role-specific dashboards and technician average ratings.

**Controller / Service / Provider Separation:** Controllers parse HTTP routes, params (`PositiveIntPipe`), and DTOs, then delegate business logic to Services. Services inject `@Inject(FIXFLOW_STORE) store: FixFlowStore` via constructor dependency injection—never instantiating storage manually.

**Fake Storage Replacement:** Because services depend on the `FIXFLOW_STORE` interface rather than a concrete class, `test/fake-storage.spec.ts` swaps `FIXFLOW_STORE` to a `FakeFixFlowStore` using NestJS `Test.createTestingModule(...).overrideProvider` / `{ provide: FIXFLOW_STORE, useClass: FakeFixFlowStore }` without changing a single line of `CategoriesService` or `RequestsService`.

---

## 2. Validation, Middleware, Guards, and Interceptor

- **DTO Validation:** Global `ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true })` trims human-readable text, preserves password whitespace, rejects unknown/prohibited fields (`status`, `requesterId`, etc.), strictly parses numeric query values (`parseStrictInt`), and validates route IDs via `PositiveIntPipe`.
- **Middleware (`RequestLoggerMiddleware`):** Assigns a UUID to `req.requestId` and `X-Request-Id`, then logs `METHOD URL STATUS DURATION [requestId=...]` on `res.on('finish')`—logging accepted and rejected requests alike without ever logging passwords, tokens, or `Authorization` headers.
- **Guards (`JwtAuthGuard`, `RolesGuard`):** `JwtAuthGuard` verifies the `Bearer` JWT and attaches `req.user`. `RolesGuard` reads `@Roles(...)` metadata and returns `403` when the user's role is not permitted.
- **Interceptor (`ResponseInterceptor`):** Wraps successful JSON responses into `{ success: true, data, requestId }` without double-wrapping and lets exceptions pass directly to NestJS's standard error response handler.

---

## 3. Instrumented Request Lifecycle (`POST /api/requests`)

NestJS executes stages in this exact order: **Middleware → Guards → Interceptor (Before) → Pipes → Controller/Service → Interceptor (After)**.

1. **Successful Request (`201 Created`):**
   - `RequestLoggerMiddleware` assigns `X-Request-Id`
   - `JwtAuthGuard` verifies token → `RolesGuard` confirms `REQUESTER`
   - `ResponseInterceptor` logs entry
   - Global `ValidationPipe` trims and validates `CreateRequestDto`
   - `RequestsController.create` → `RequestsService.create` updates store
   - `ResponseInterceptor` wraps result in `{ success: true, data, requestId }`
   - `res.on('finish')` logs `POST /api/requests 201`
2. **Authentication Failure (`401 Unauthorized`):**
   - `RequestLoggerMiddleware` assigns `X-Request-Id`
   - `JwtAuthGuard` rejects missing/invalid/expired token with `401`
   - **Skipped:** `RolesGuard`, `ResponseInterceptor`, `ValidationPipe`, `Controller`, `Service`
   - `res.on('finish')` logs `POST /api/requests 401`
3. **Validation Failure (`400 Bad Request`):**
   - `RequestLoggerMiddleware` assigns `X-Request-Id`
   - `JwtAuthGuard` and `RolesGuard` pass
   - `ResponseInterceptor` enters before pipe
   - `ValidationPipe` rejects invalid DTO with `400`
   - **Skipped:** `Controller` and `Service` (`ResponseInterceptor` forwards the `400` error unwrapped)
   - `res.on('finish')` logs `POST /api/requests 400`

---

## 4. Concurrency Strategy & In-Memory Limitation

All capacity checks (requester 5-active limit, technician 3-active limit) and state transitions check conditions and mutate arrays **synchronously in one turn** with no `await` gaps in between. Under Node.js's single-threaded event loop, simultaneous `Promise.all` calls execute one after another without interleaving, preventing race-condition overbooking. Because storage is purely in memory, all state resets to seed data whenever the server restarts.
