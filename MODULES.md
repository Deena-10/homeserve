# HomeServe: Module Plan

This file splits the project into modules that are built one at a time. It works together with `PROJECT_DETAILS.md` (the full specification) and `AGENTS.md` (the rules for the AI agent).

- `PROJECT_DETAILS.md` says **what** to build (endpoints, tables, rules). This file says **in what order and in what pieces**.
- Do not duplicate the specification here. Each module points to the relevant sections of `PROJECT_DETAILS.md`.
- Work on **one module at a time**, in the order given. Do not start a module until the previous one is complete and committed, unless I say so.

---

## 1. Progress tracker

The agent updates this table at the end of each module (in its own commit, message: `marked module <id> complete`).

| ID | Module | Status |
|---|---|---|
| 0.1 | Restructure backend folders | [x] done |
| 0.2 | Rename packages and ids, remove old user prototype | [x] done |
| 0.3 | Java 21, dependencies, Maven wrapper | [x] done |
| 0.4 | Config, Flyway baseline, health-only security, Testcontainers tests | [x] done |
| 0.5 | Dockerfile and README per backend service | [x] done |
| 0.6 | Gateway and catalog-service skeletons | [x] done |
| 0.7 | Infrastructure: env example, init.sql, docker compose | [x] done |
| 0.8 | Frontend skeletons (three apps) | [ ] |
| 0.9 | CI workflow, root README, docs | [ ] |
| 1 | Authentication and security | [ ] |
| 2 | User profiles and addresses | [ ] |
| 3 | Service catalog | [ ] |
| 4 | Provider onboarding and verification | [ ] |
| 5 | Booking creation | [ ] |
| 6 | Job fulfilment (provider side) | [ ] |
| 7 | Reviews and ratings | [ ] |
| 8 | Admin operations and earnings | [ ] |
| 9 | Hardening and polish | [ ] |
| 10 | Events and notifications (optional) | [ ] |
| 11 | Payments (optional) | [ ] |
| 12 | Real-time: live status and chat (optional) | [ ] |
| 13 | Nearby search and auto-assignment (optional) | [ ] |
| 14 | Observability (optional) | [ ] |
| 15 | Deployment (optional) | [ ] |

---

## 2. How every module is worked

Each module runs through the same four stages. **Stop at the end of each stage and wait for me to say "continue".**

**Stage 1: Plan (no code)**
- Read the module section below and the referenced parts of `PROJECT_DETAILS.md`.
- List: files to create or change, Flyway migrations, endpoints, tests, and the planned commits.
- List assumptions and questions. Do not write code until I approve the plan.

**Stage 2: Backend**
- Order of work: Flyway migration, entity, repository, DTOs, service logic, controller, security and ownership checks, validation, error handling, tests.
- Run the tests. Start the service (or the compose stack) and confirm it works.
- Give me a short manual test guide: the exact requests (for example curl or Swagger steps) and the expected responses, so I can verify it myself.
- Commit in small logical commits (see AGENTS.md).

**Stage 3: Frontend** (skip if the module has no frontend part)
- Build the pages listed for the module, using the conventions in `PROJECT_DETAILS.md` section 10: React Query, Zod validation, loading, empty and error states, role-protected routes.
- Run `npm run build` and lint. Fix errors.
- Give me a manual test guide for the screens.
- Commit per app or per page group.

**Stage 4: Close**
- Update `docs/api-spec.md` for new endpoints, and the README of each touched service or app.
- Update the tracker in this file.
- Report using the format in AGENTS.md section 9, and state the next module.

### Module rules
- **Scope discipline:** build only what the module lists. If something from a later module would be convenient, do not build it. Note it as a follow-up instead.
- **Dependencies:** if a module needs an endpoint from another service, the module that needs it creates it (listed as "Internal endpoints" where relevant).
- **Always shippable:** at the end of every stage the repository builds, tests pass, and `docker compose up` works.
- **Tests are part of the module,** not a later task. Minimum: unit tests for business rules and Testcontainers integration tests for the main API flows.
- **Database changes** only through new Flyway migration files. Never edit a migration that has been committed.
- **Ask first** before adding any dependency not listed in `PROJECT_DETAILS.md` section 4.

### Module done checklist (applies to every module)
- [ ] Code builds, all tests pass
- [ ] Works through Swagger or curl, and through the UI where applicable
- [ ] Authorization and ownership checks in place
- [ ] Errors use the standard format (`PROJECT_DETAILS.md` section 9)
- [ ] Flyway migration included for any schema change
- [ ] `docs/api-spec.md` and READMEs updated
- [ ] Commits made, tracker updated, nothing pushed

---

## 3. Module 0: Foundation

Reference: `PROJECT_DETAILS.md` sections 3, 5, 6, 12, 13. Each sub-step is one stage-sized piece of work. Do one at a time and commit after each.

### 0.1 Restructure backend folders (done)
Nested service folders flattened, nested git files removed.

### 0.2 Rename packages and ids, remove old user prototype
- Set `groupId` to `com.homeserve`. Set artifact ids to `auth-service`, `user-service`, `booking-service`.
- Move Java packages with `git mv` (own commit), then update package declarations and imports (second commit): `com.homeserve.auth`, `com.homeserve.user`, `com.homeserve.booking`. Rename the application classes to match (`AuthServiceApplication`, `UserServiceApplication`, `BookingServiceApplication`).
- Remove the old user prototype (`Users`, `UserController`, `UserService`, `UserRepository`, permit-all `SecurityConfig`) with `git rm`.
- Done when: all three services compile.

### 0.3 Java 21, dependencies, Maven wrapper
- Java 21. Add: actuator, validation, flyway-core, flyway-database-postgresql, springdoc-openapi, mapstruct (with processor and lombok binding), Testcontainers (postgresql, junit-jupiter).
- Regenerate the Maven wrapper in each service (`mvn wrapper:wrapper`), commit `.mvn/`.
- Done when: `.\mvnw.cmd -v` works and the build passes in all three.

### 0.4 Config, Flyway baseline, health-only security, tests
- `application.yml`, `application-dev.yml`, `application-prod.yml` per service with `${ENV_VAR:default}` placeholders only, `server.port=${PORT:<default>}`, `ddl-auto: validate`, Flyway on the service's own schema, health endpoint exposed.
- `V1__init.sql` baseline migration per service (empty baseline is fine for now).
- Security: permit only `/actuator/health/**` (and Swagger in dev). Everything else denied.
- `contextLoads` tests use Testcontainers PostgreSQL, not H2.
- Done when: tests pass and each service starts against a local Postgres on port 5433.

### 0.5 Dockerfile and README per backend service
- Multi-stage Dockerfile per service (build with Maven on a JDK 21 image, run on a JRE 21 image, non-root user).
- Short README per service: purpose, port, env variables, how to run, how to test.

### 0.6 Gateway and catalog-service skeletons
- `backend/gateway` (port 8080): Spring Cloud Gateway (reactive, no `spring-boot-starter-web`), release train compatible with Spring Boot 3.5.x (state the chosen version), routes to the four services, CORS from `ALLOWED_ORIGINS`, health endpoint.
- `backend/catalog-service` (port 8083, schema `catalog`): same baseline as the other services.
- Done when: both build, test and start.

### 0.7 Infrastructure
- `.env.example` (section 12 of the spec), `infrastructure/postgres/init.sql` creating schemas `auth`, `users`, `catalog`, `booking`.
- `infrastructure/docker-compose.yml`: Postgres (`5433:5432`), MinIO, the four services and the gateway, `JAVA_TOOL_OPTIONS=-Xmx256m` per service. Redis is skipped for now.
- Done when: `docker compose up` starts everything and `/actuator/health` returns UP directly and through the gateway.

### 0.8 Frontend skeletons
- `frontend/customer-web` (5173), `provider-web` (5174), `admin-web` (5175): Vite, React, TypeScript strict, Tailwind, React Router, TanStack Query, Axios (base URL from `VITE_API_URL`), Zod, Zustand, ESLint, Prettier, `.env.example`, short README.
- Each app shows a simple home page and a "gateway health" check that calls the backend through `VITE_API_URL`.
- Done when: `npm run build` and lint pass in all three, and the health check works against the running stack.

### 0.9 CI, root README, docs
- `.github/workflows/ci.yml`: build and test the backend services and build the frontends.
- Rewrite the root `README.md` in plain text with no emoji. **Before replacing it, list the ideas in the old README that are not in the spec (for example gRPC, Aadhaar mock, matching-service) so I can decide what to keep.**
- Fill `docs/architecture.md` (diagram, services, decisions) and start `docs/api-spec.md`.

---

## 4. Core modules (the MVP)

### Module 1: Authentication and security
Reference: spec sections 7.1, 8, 9, 10. Service: `auth-service`, `gateway`, all three frontends.

- **Backend (auth-service):** migration for `auth_users` and `refresh_tokens`; register (CUSTOMER or PROVIDER only), login, refresh with token rotation, logout, change password; admin list accounts and block or unblock; BCrypt; JWT with claims `sub`, `role`, `email`, `name`; blocked users cannot log in or refresh; seed one ADMIN account from environment variables.
- **Gateway:** JWT validation, public route list, forward `X-User-Id` and `X-User-Role`, standard JSON error for 401 and 403, CORS from `ALLOWED_ORIGINS`.
- **Shared security convention:** each service validates the JWT itself with the shared secret; `/internal/**` is not routed by the gateway and requires `INTERNAL_API_KEY`.
- **Frontend:** login and register pages (customer-web registers CUSTOMER, provider-web registers PROVIDER, admin-web has login only), Zustand auth store, Axios interceptor that attaches the token and refreshes on 401, role-protected routes, logout.
- **Tests:** token service unit tests; integration tests for register, login, refresh rotation, reuse of a revoked refresh token, blocked user, wrong password.
- **Done when:** a customer, a provider and the admin can each log in through their own app, and a customer token is rejected on an admin route with 403.

### Module 2: User profiles and addresses
Reference: spec section 7.2 (profile and address parts). Service: `user-service`; app: `customer-web`.

- **Backend:** migration for `user_profiles` and `addresses`; `GET/PUT /api/users/me` with lazy profile creation from the JWT claims; address CRUD with ownership checks and a single default address; internal `GET /internal/addresses/{id}` (used later by booking).
- **Frontend (customer-web):** profile page, address list, add, edit and delete forms with validation.
- **Tests:** lazy creation is idempotent, a user cannot read or change another user's address, default address handling.
- **Done when:** a logged-in customer can manage their profile and addresses in the UI.

### Module 3: Service catalog
Reference: spec section 7.3. Service: `catalog-service`; apps: `customer-web`, `admin-web`.

- **Backend:** migration for `categories` and `services` with seed categories; public list, search and detail; admin CRUD with activate and deactivate (no hard delete of used items); internal `GET /internal/services/{id}`.
- **Frontend:** customer-web home with categories and search, service list and service detail; admin-web pages to manage categories and services.
- **Tests:** public endpoints need no token, admin endpoints require ADMIN, inactive items are hidden from the public.
- **Done when:** the admin can add a service and a customer can find it.

### Module 4: Provider onboarding and verification
Reference: spec section 7.2 (provider parts), section 12 rule 7 (storage). Service: `user-service`; apps: `provider-web`, `admin-web`, `customer-web`.

- **Backend:** migration for provider tables; provider profile create and update; services offered (validate service ids against the catalog internal endpoint); document upload through an S3-compatible storage abstraction (MinIO in compose, file type and size limits); weekly availability and online toggle; admin list of pending providers and approve or reject with remarks; public provider search and detail (APPROVED only); internal `GET /internal/providers/{id}`.
- **Frontend:** provider-web onboarding (profile, services, documents, availability) with a verification status banner; admin-web approval page with document viewing; customer-web provider list on the service detail page.
- **Tests:** only APPROVED providers are public, a provider cannot edit another provider's data, upload rejects invalid files, approval changes status and records the reviewer.
- **Done when:** a new provider can register, onboard and be approved by the admin, then appears to customers.

### Module 5: Booking creation
Reference: spec sections 7.4, 7.5. Service: `booking-service`; app: `customer-web`.

- **Backend:** migration for `bookings`, `booking_images`, `booking_status_history`; create booking (fetch service from catalog and address from user-service through internal endpoints, store snapshots, generate completion OTP); my bookings with pagination and status filter; booking detail with history; cancel with reason; problem photo upload; the status state machine as one class with its own unit tests.
- **Frontend (customer-web):** booking form (service, date and time slot, saved address, description, photos), my bookings with status tabs, booking detail with a status timeline and cancel.
- **Tests:** snapshot values are stored, invalid transitions are rejected, a customer cannot see another customer's booking, past dates are rejected.
- **Done when:** a customer can create and cancel a booking and see its history.

### Module 6: Job fulfilment (provider side)
Reference: spec sections 7.4, 7.5. Service: `booking-service`; app: `provider-web`.

- **Backend:** open requests matching the provider's services and city; accept (race-safe, HTTP 409 for the loser) and reject; status updates (on the way, in progress); completion with the customer's OTP; full status history; scheduled job that expires unaccepted requests after a configurable timeout.
- **Frontend (provider-web):** dashboard (new requests, upcoming, completed), job detail with action buttons and OTP entry.
- **Tests:** a concurrency test where two providers accept at the same moment and only one wins; wrong OTP is rejected; only the assigned provider can change status.
- **Done when:** a provider can take a job from request to completed, and the customer sees every status change.

### Module 7: Reviews and ratings
Reference: spec sections 7.4, 7.5. Services: `booking-service`, `user-service`; apps: `customer-web`, `provider-web`.

- **Backend:** review endpoint (COMPLETED bookings only, one per booking); update the provider's rating through the internal `PATCH /internal/providers/{id}/rating` call; reviews list for a provider.
- **Frontend:** review form on a completed booking; rating shown on provider cards; provider-web reviews page.
- **Tests:** second review rejected, review before completion rejected, rating average and count are correct.
- **Done when:** a completed job can be reviewed and the provider's rating updates.

### Module 8: Admin operations and earnings
Reference: spec sections 7.1, 7.4, 10. Services: `booking-service`, `auth-service`; apps: `admin-web`, `provider-web`.

- **Backend:** admin bookings list with filters; assign or reassign a provider (provider must be APPROVED and offer the service); admin stats (counts by status, revenue, top services); provider earnings summary by date range.
- **Frontend:** admin-web dashboard with charts, all bookings page, assign action, users page with block and unblock; provider-web earnings page.
- **Tests:** only ADMIN can reach admin endpoints, assignment rules, earnings totals.
- **Done when:** the admin can see and manage everything, and providers can see their earnings. The MVP is now complete.

### Module 9: Hardening and polish
Reference: spec sections 8, 9, 15.

- Review every endpoint for validation, ownership checks and the standard error format.
- Pagination on every list. Add database indexes for common queries (booking status, provider, customer, scheduled time).
- Fill test gaps on the main flows. Make CI green.
- Complete `docs/api-spec.md` and `docs/architecture.md`. README with setup steps and screenshots.
- Clean up: no unused code, no TODOs without context, no leftover debug output.
- Tag the milestone locally: `mvp-complete` (I push it myself).

---

## 5. Optional modules (after the MVP)

Each of these gets its own plan stage and approval before work starts.

- **Module 10: Events and notifications.** Kafka, events listed in `docs/kafka-events.md`, a `notification-service` that sends email on booking events.
- **Module 11: Payments.** Razorpay in test mode, order creation, payment verification, commission, provider payouts, refund on cancellation, idempotent payment APIs.
- **Module 12: Real-time.** WebSocket (STOMP) for live booking status, in-app chat between customer and provider, push notifications.
- **Module 13: Nearby search and auto-assignment.** PostGIS for finding providers by distance, auto-assignment by distance, rating and availability.
- **Module 14: Observability.** Metrics with Prometheus and Grafana, structured logs, request tracing across services, error tracking.
- **Module 15: Deployment (my choice, either route).** Option A: Vercel or Netlify plus a backend host. Option B: AWS with a domain. Follow `PROJECT_DETAILS.md` section 19.

---

## 6. Prompts to use with the agent

**Start a module (stage 1):**
```
Read AGENTS.md, PROJECT_DETAILS.md and MODULES.md. Work on module <ID> only. Do stage 1 (plan) only: list the files, migrations, endpoints, tests, planned commits, and any questions. Write no code until I approve. Local git only; no push, pull or fetch.
```

**Approve and continue:**
```
Plan approved. Do stage 2 (backend) only, commit locally in small commits, give me a manual test guide, then stop.
```
```
Continue with stage 3 (frontend) only, then stop.
```
```
Continue with stage 4 (close). Update the docs and the tracker, then give the report and stop.
```

**If the agent drifts:**
```
Stop. You are outside the scope of module <ID>. Re-read MODULES.md section 2 (module rules), list what you changed outside the scope, and wait for my instructions.
```
