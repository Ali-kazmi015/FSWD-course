# FixFlow-Simple — Architecture & Request Lifecycle

## 1. Module Architecture & Dependency Injection

FixFlow-Simple separates responsibilities cleanly across six NestJS modules wired into `AppModule`:

- **`StorageModule`**: Registers and exports the custom `FIXFLOW_STORE` provider (`InMemoryFixFlowStore`).
- **`UsersModule`**: Imports `StorageModule`; finds/creates `REQUESTER` users and removes `passwordHash` via `toSafeUser()`.
- **`AuthModule`**: Imports `UsersModule` and global `JwtModule`; handles registration, `bcryptjs` password hashing, and JWT login.
- **`CategoriesModule`**: Manages service categories (public active listing + dispatcher create/update/deactivate).
- **`RequestsModule`**: Implements request creation, ownership checks, 5-active-request and 3-active-job limits, status transitions, chronological `statusHistory`, search/pagination, and feedback.
- **`ReportsModule`**: Calculates role-specific dashboards and technician average ratings.

**How `FIXFLOW_STORE` Works:**  
Services never create storage directly with `new InMemoryFixFlowStore()`. Instead, they declare `@Inject(FIXFLOW_STORE) private readonly store: FixFlowStore` in their constructor. Because services depend on the `FixFlowStore` TypeScript interface and the `FIXFLOW_STORE` token, `test/fake-storage.spec.ts` can swap `InMemoryFixFlowStore` for `FakeFixFlowStore` on the real `CategoriesService` using `.overrideProvider(FIXFLOW_STORE).useClass(FakeFixFlowStore)` without changing any business-service code.

---

## 2. NestJS Request Lifecycle

Every incoming HTTP request travels through NestJS stages in this strict order:

```text
Request ──▶ Middleware ──▶ Guards ──▶ Interceptor (Before) ──▶ Pipes ──▶ Controller ──▶ Service ──▶ Interceptor (After) ──▶ Response
```

1. **Middleware (`RequestIdMiddleware`):** Runs first for all routes. Reuses a valid incoming `X-Request-Id` (1–100 chars) or generates a UUID, saves it on `request.requestId`, sets the `X-Request-Id` response header, and registers a `res.on('finish')` handler to log `[requestId] METHOD PATH STATUS DURATION` (using `req.path` so query secrets, tokens, and bodies are never logged).
2. **Guards (`JwtAuthGuard` → `RolesGuard`):**
   - `JwtAuthGuard` verifies the `Bearer` JWT against `JWT_SECRET` (throwing `401` if missing, invalid, or expired) and loads the current user from storage onto `request.user`.
   - `RolesGuard` checks `@Roles(...)` metadata against `request.user.role` (throwing `403` if not permitted).
3. **Interceptor Entry (`ResponseInterceptor`):** Enters right before pipes/controller.
4. **Pipes (`ValidationPipe` & `PositiveIntPipe`):**
   - Global `ValidationPipe` (`transform: true`, `whitelist: true`, `forbidNonWhitelisted: true`) trims text, strips/rejects unknown fields, and validates DTO rules (`400` on invalid input).
   - `PositiveIntPipe` validates numeric route `:id` params (`400` on `abc`, `1.5`, `0`, `-1`).
5. **Controller & Service:** Controller receives validated DTOs and `@CurrentUser()`, and delegates business rules/state updates to the Service.
6. **Interceptor Exit (`ResponseInterceptor`):** Wraps successful outputs in `{ success: true, data, requestId }` without double-wrapping or wrapping exceptions.

---

## 3. Lifecycle Cases Compared (Success vs. 401 vs. 400)

| Scenario | Stages Executed | Stages Skipped | Final Output |
| :--- | :--- | :--- | :--- |
| **Success (`200` / `201`)** | Middleware → Guards → Interceptor (Before) → Pipes → Controller → Service → Interceptor (After) → Middleware (`finish` log) | None | `{ success: true, data, requestId }` |
| **Auth Failure (`401`)** | Middleware → `JwtAuthGuard` throws `401` → Middleware (`finish` log) | `RolesGuard`, Interceptor, Pipes, Controller, Service | Standard `401` JSON error (not wrapped) |
| **Validation Failure (`400`)** | Middleware → Guards pass → Interceptor (Before) → `ValidationPipe` throws `400` → Middleware (`finish` log) | Controller, Service, Interceptor `map()` | Standard `400` JSON error (not wrapped) |

**Key takeaway for viva:** **Guards run BEFORE Pipes.** That is why an unauthenticated user sending invalid JSON to a protected route receives **`401 Unauthorized`** immediately before body validation runs.
