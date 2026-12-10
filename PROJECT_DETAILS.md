# HomeServe: Home Service Marketplace Platform

> This file is the single source of truth for the project. It is written to be given to an AI coding assistant (Claude Code, OpenAI Codex/ChatGPT, Google Antigravity, Cursor, etc.). Read the whole file before writing code, and follow the "Instructions for the AI assistant" section at the end.
>
> **This is NOT a fresh repo.** Earlier code already exists (about 7 months old). See section 3 before creating anything.

---

## 1. Project overview

HomeServe is a marketplace where **customers** book home services (electrician, plumber, painter, cleaner, carpenter, AC repair and others) and **service providers** accept and complete those jobs. An **admin** manages providers, the service catalog, bookings and revenue.

- **Purpose:** learning project (microservices, real-time features, deployment)
- **Region assumption:** India (Tamil Nadu first). Currency INR, timezone Asia/Kolkata, payment gateway Razorpay (test mode).
- **Deployment:** optional and decided later (see section 18). The code must be deployment-ready from the start (see section 12).

## 2. Roles

| Role | Description |
|---|---|
| `CUSTOMER` | Searches services, books, pays, reviews |
| `PROVIDER` | Registers, gets verified, accepts and completes jobs, sees earnings |
| `ADMIN` | Approves providers, manages catalog, monitors bookings, handles disputes |

Admin is **not** a microservice. It is a separate React app (`frontend/admin-web`) that uses the same services through the gateway with the `ADMIN` role.

## 3. Current repo state and migration notes

The repo (`homeserve`, branch `restructure`, backup tag `old-version-backup`) currently looks like this:

```
homeserve/
├── backend/
│   ├── auth-service/Auth-service/pom.xml            # nested folder, needs flattening
│   ├── booking-service/Booking-service/pom.xml      # nested folder, needs flattening
│   ├── user-service/user-application/pom.xml        # nested folder, needs flattening
│   └── README.md                                    # empty
├── frontend/README.md                               # empty, no frontend code yet
├── infrastructure/README.md                         # empty
├── docs/
│   ├── api-spec.md                                  # empty
│   ├── architecture.md                              # empty
│   └── kafka-events.md                              # empty
├── .gitignore
└── README.md
```

**Migration rules:**
1. **Keep the existing top-level folder names:** `frontend`, `backend`, `infrastructure`, `docs`. Do not rename them.
2. **Flatten the nested service folders** so each `pom.xml` sits directly inside its service folder. Example: `backend/auth-service/Auth-service/pom.xml` becomes `backend/auth-service/pom.xml`. Use `git mv` so history is preserved. Same for `booking-service` and `user-service`.
3. **Audit before changing.** Existing code (auth, user, security, booking) may be reusable. Compare it with this spec, report differences, and reuse what fits. Do not delete or rewrite working code without asking.
4. **Check for secrets.** If any passwords, JWT secrets or keys are hardcoded in `application.properties/yml`, move them to environment variables and tell me, so I can rotate them (they remain in Git history).
5. Check the existing Java and Spring Boot versions in the `pom.xml` files. Target is Java 21 and Spring Boot 3.x. Propose the upgrade path if they differ.
6. The empty `docs/*.md` files are meant to be filled as the project grows (see section 17).
7. The Maven wrapper is broken in the existing services: `mvnw.cmd` exists but the `.mvn/wrapper/` folder is missing (it was blocked by the old `.gitignore`). After flattening, regenerate the wrapper inside each service folder with `mvn wrapper:wrapper`, verify with `.\mvnw.cmd -v`, and commit the `.mvn/` folder.
8. The `.gitignore` has already been fixed so it no longer ignores `*.properties`, `application-dev/prod.yml`, `*.sql` or `.env.example`. Application config files (`application.yml`, `application-dev.yml`, `application-prod.yml`) and Flyway/init SQL files **must be committed**, and may contain only `${ENV_VAR:default}` placeholders, never real secrets. Real values go in `.env`, which stays ignored. Do not re-add the removed ignore rules.
9. The old services have **no `application.properties/yml` in the repo** (it was ignored by the old `.gitignore`). Create fresh config in each service that reads from environment variables as described in section 12. If a local copy of old config is found, ask me before using it.

## 4. Tech stack

**Frontend:** React 18 + TypeScript, Vite, React Router, TanStack Query, Axios, React Hook Form + Zod, Tailwind CSS + shadcn/ui, Zustand (auth/session state)

**Backend:** Java 21, Spring Boot 3.x, Maven, Spring Web, Spring Data JPA, Spring Security + JWT, Spring Validation, Spring Boot Actuator, Spring Cloud Gateway, Lombok, MapStruct, springdoc-openapi (Swagger UI), Flyway

**Local environment (developer machine, Windows 11, PowerShell):** JDK 21 (Eclipse Temurin, `JAVA_HOME` set), Maven 3.10, Node 24, Docker with Compose v5, and a local PostgreSQL 17 install already using port 5432.

**Data:** PostgreSQL 17 (one instance, one schema per service), Redis (later), PostGIS (later), S3-compatible storage for uploads (MinIO locally)

**Messaging (later phase):** Apache Kafka (events are documented in `docs/kafka-events.md`)

**Tooling:** Docker, Docker Compose, Git, GitHub Actions, JUnit 5, Mockito, Testcontainers, Vitest, React Testing Library, ESLint, Prettier

**Later:** WebSocket (STOMP), Firebase Cloud Messaging, Razorpay, Prometheus + Grafana

## 5. Architecture

```
React apps: customer-web | provider-web | admin-web
                        |
              API Gateway (Spring Cloud Gateway)  :8080
                        |
  auth-service :8081 | user-service :8082 | catalog-service :8083 | booking-service :8084
                        |
         PostgreSQL (schemas: auth, users, catalog, booking)
```

Services are split by **business capability, not by user type**.

| Service | Port | Schema | Owns |
|---|---|---|---|
| `gateway` | 8080 | none | Routing, CORS, JWT verification, forwards `X-User-Id` and `X-User-Role` headers |
| `auth-service` | 8081 | `auth` | Login identity: email, phone, password hash, role, account status, JWT and refresh tokens |
| `user-service` | 8082 | `users` | Profiles, customer addresses, provider profiles, provider services offered, documents, verification, availability |
| `catalog-service` | 8083 | `catalog` | Categories and services (name, pricing type, base price) |
| `booking-service` | 8084 | `booking` | Bookings, status history, images, reviews (payments later) |
| `notification-service` (later) | | | Email, SMS, push, driven by Kafka events |
| `payment-service` (later) | | | Razorpay orders, commission, payouts |

### Architecture rules
1. **Database per service:** each service uses only its own Postgres schema. **No cross-schema joins and no foreign keys across services.** Store another service's ID as a plain `UUID` column.
2. **Snapshot data that must not change.** A booking stores `service_name`, price and the address as they were at booking time.
3. In the MVP, services call each other over REST (WebClient). Introduce Kafka events in a later phase (Phase 6), not before.
4. All primary keys are `UUID`. All timestamps are `TIMESTAMPTZ` stored in UTC.
5. Services must be **stateless** (no local session or file storage).
6. Memory note: each JVM service needs a few hundred MB of RAM. For low-memory machines or free hosting, limit heap (`JAVA_TOOL_OPTIONS=-Xmx256m`) and run only the services needed.

## 6. Target repository structure

```
homeserve/
├── frontend/
│   ├── customer-web/          # React + TS (Vite), port 5173
│   ├── provider-web/          # React + TS (Vite), port 5174
│   ├── admin-web/             # React + TS (Vite), port 5175
│   ├── shared/                # optional: shared TS types and API helpers
│   └── README.md
├── backend/
│   ├── gateway/
│   ├── auth-service/
│   ├── user-service/
│   ├── catalog-service/
│   ├── booking-service/
│   └── README.md
├── infrastructure/
│   ├── docker-compose.yml     # postgres, minio, redis, all backend services
│   ├── docker-compose.prod.yml
│   ├── postgres/init.sql      # creates schemas: auth, users, catalog, booking
│   ├── caddy/Caddyfile        # optional, for VM deployment
│   └── README.md
├── docs/
│   ├── api-spec.md            # endpoint reference (keep updated)
│   ├── architecture.md        # diagrams and decisions (keep updated)
│   └── kafka-events.md        # event catalog (filled in Phase 6)
├── .github/workflows/         # ci.yml (build + test)
├── .env.example
├── .gitignore
├── PROJECT_DETAILS.md
└── README.md
```

### Java package layout (each service)
Base package `com.homeserve.<service>` (`auth`, `user`, `catalog`, `booking`, `gateway`). If the existing code already uses a different consistent base package or `groupId`, report it and ask before renaming.

```
com.homeserve.<service>
├── config/        # security, cors, openapi, beans
├── controller/    # REST controllers (thin)
├── service/       # business logic
├── repository/    # Spring Data JPA
├── entity/        # JPA entities
├── dto/           # request/response records
├── mapper/        # MapStruct
├── exception/     # custom exceptions + GlobalExceptionHandler
└── client/        # WebClient calls to other services
```
Flyway migrations live in `src/main/resources/db/migration` (`V1__init.sql`, `V2__...`).

## 7. Service specifications

### 7.1 auth-service (schema `auth`)

**Tables**
```
auth_users(id, name, email UNIQUE, phone UNIQUE, password_hash, role, status, email_verified, created_at, updated_at)
  role: CUSTOMER | PROVIDER | ADMIN
  status: ACTIVE | BLOCKED
refresh_tokens(id, user_id, token_hash, expires_at, revoked, created_at)
```

**Endpoints**
| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | public | Register CUSTOMER or PROVIDER (ADMIN cannot self-register) |
| POST | `/api/auth/login` | public | Returns access token (15 min) + refresh token (7 days) |
| POST | `/api/auth/refresh` | public | Rotate refresh token |
| POST | `/api/auth/logout` | auth | Revoke refresh token |
| POST | `/api/auth/change-password` | auth | Change password |
| GET | `/api/admin/auth/users` | ADMIN | List and filter accounts |
| PATCH | `/api/admin/auth/users/{id}/status` | ADMIN | Block or unblock |

**JWT claims:** `sub` (userId), `role`, `email`, `name`, `iat`, `exp`. Algorithm HS256 with secret from `JWT_SECRET` (upgrade to RS256 later). Passwords hashed with BCrypt. Seed one ADMIN user through a Flyway migration or env-driven bootstrap.

### 7.2 user-service (schema `users`)

Profiles are created **lazily**: `GET /api/users/me` creates the profile row if it does not exist, using the id, name, email and role from the JWT. This avoids a distributed transaction at registration.

**Tables**
```
user_profiles(id  -- same UUID as auth_users.id, name, email, phone, photo_url, created_at, updated_at)
addresses(id, user_id, label, line1, line2, city, state, pincode, latitude, longitude, is_default, created_at)
provider_profiles(id, user_id UNIQUE, display_name, bio, experience_years, city, service_radius_km,
                  latitude, longitude, verification_status, rating_avg, rating_count, online, created_at, updated_at)
  verification_status: PENDING | APPROVED | REJECTED | SUSPENDED
provider_services(id, provider_id, service_id, custom_price)     -- service_id is a catalog-service UUID (no FK)
provider_documents(id, provider_id, doc_type, file_url, status, reviewed_by, reviewed_at, remarks)
  doc_type: ID_PROOF | ADDRESS_PROOF | CERTIFICATE | PHOTO
provider_availability(id, provider_id, day_of_week, start_time, end_time)
provider_time_off(id, provider_id, date, reason)
```

**Endpoints**
| Method | Path | Access | Purpose |
|---|---|---|---|
| GET/PUT | `/api/users/me` | auth | Own profile |
| GET/POST/PUT/DELETE | `/api/users/me/addresses` | CUSTOMER | Manage addresses |
| GET | `/api/providers?serviceId=&city=&minRating=` | public | Approved providers offering a service |
| GET | `/api/providers/{id}` | public | Provider public profile |
| GET/POST/PUT | `/api/provider/profile` | PROVIDER | Own provider profile and verification status |
| PUT | `/api/provider/services` | PROVIDER | Set services offered and prices |
| POST | `/api/provider/documents` | PROVIDER | Upload verification document (multipart) |
| PUT | `/api/provider/availability` | PROVIDER | Weekly availability |
| PATCH | `/api/provider/online` | PROVIDER | Online/offline toggle |
| GET | `/api/admin/providers?status=PENDING` | ADMIN | Providers awaiting review |
| PATCH | `/api/admin/providers/{id}/verification` | ADMIN | Approve or reject (with remarks) |
| GET | `/internal/addresses/{id}` | internal | Address lookup for booking-service |
| GET | `/internal/providers/{id}` | internal | Provider city, offered service IDs, status |
| PATCH | `/internal/providers/{id}/rating` | internal | Update rating (called by booking-service) |

Only `APPROVED` providers appear in public searches.

### 7.3 catalog-service (schema `catalog`)

**Tables**
```
categories(id, name UNIQUE, slug UNIQUE, description, icon_url, active, created_at)
services(id, category_id, name, description, pricing_type, base_price, unit, duration_minutes, active, created_at)
  pricing_type: FIXED | HOURLY | PER_SQFT | QUOTE
```

**Endpoints**
| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/catalog/categories` | public | List active categories |
| GET | `/api/catalog/services?categoryId=&q=` | public | Search and list services |
| GET | `/api/catalog/services/{id}` | public | Service detail |
| POST/PUT/DELETE | `/api/admin/catalog/categories` | ADMIN | Manage categories |
| POST/PUT/DELETE | `/api/admin/catalog/services` | ADMIN | Manage services |
| GET | `/internal/services/{id}` | internal | Service lookup for booking-service |

Seed initial categories through Flyway: Electrician, Plumber, Painter, Cleaner, Carpenter, AC Repair, Pest Control.

### 7.4 booking-service (schema `booking`)

**Tables**
```
bookings(id, customer_id, provider_id NULL, service_id, service_name, category_name,
         price_type, estimated_price, final_price, scheduled_start, scheduled_end,
         address_snapshot JSONB, problem_description, status, cancel_reason,
         completion_otp, version, created_at, updated_at)
booking_images(id, booking_id, file_url, uploaded_by, created_at)
booking_status_history(id, booking_id, from_status, to_status, changed_by, note, changed_at)
reviews(id, booking_id UNIQUE, customer_id, provider_id, rating SMALLINT CHECK 1..5, comment, created_at)
```

**Endpoints**
| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/bookings` | CUSTOMER | Create booking (serviceId, slot, addressId, description). The service fetches service details from catalog-service and the address from user-service, then stores snapshots |
| GET | `/api/bookings/my` | CUSTOMER/PROVIDER | Own bookings (paginated, filter by status) |
| GET | `/api/bookings/{id}` | participant/ADMIN | Booking detail with status history |
| POST | `/api/bookings/{id}/images` | CUSTOMER | Upload problem photos |
| POST | `/api/bookings/{id}/cancel` | CUSTOMER/PROVIDER | Cancel with reason |
| GET | `/api/provider/bookings/requests` | PROVIDER | Open requests matching the provider's services and city |
| POST | `/api/provider/bookings/{id}/accept` | PROVIDER | Accept (race-safe) |
| POST | `/api/provider/bookings/{id}/reject` | PROVIDER | Reject |
| POST | `/api/provider/bookings/{id}/status` | PROVIDER | on-the-way, start, complete (with OTP) |
| POST | `/api/bookings/{id}/review` | CUSTOMER | Review after COMPLETED (one per booking) |
| GET | `/api/provider/earnings?from=&to=` | PROVIDER | Earnings summary |
| GET | `/api/admin/bookings` | ADMIN | All bookings with filters |
| PATCH | `/api/admin/bookings/{id}/assign` | ADMIN | Assign or reassign provider |
| GET | `/api/admin/stats` | ADMIN | Counts, revenue, top services |

### 7.5 Booking status state machine

```
REQUESTED -> ACCEPTED -> PROVIDER_ON_THE_WAY -> IN_PROGRESS -> COMPLETED
REQUESTED -> CANCELLED
ACCEPTED / PROVIDER_ON_THE_WAY -> CANCELLED
REQUESTED -> EXPIRED (no provider accepted within the timeout)
```
- Every transition is validated in one service method and written to `booking_status_history`.
- **Accept must be race-safe:** use an optimistic lock (`@Version`) or an atomic `UPDATE ... WHERE status='REQUESTED' AND provider_id IS NULL`, so two providers cannot both accept. Return HTTP 409 to the loser.
- Completion requires the customer's `completion_otp` (shown to the customer, entered by the provider).
- A review is allowed only for `COMPLETED` bookings, once per booking. After saving, booking-service calls `PATCH /internal/providers/{id}/rating` on user-service.
- Cancellation rules (MVP): free before ACCEPTED; after that allowed with a reason. Fees can be added later.

## 8. Cross-service communication and security

- **Gateway** validates the JWT, then forwards `X-User-Id` and `X-User-Role` to services. Each service also validates the JWT itself using the shared secret (defense in depth). Do not trust the headers alone.
- Public routes: `/api/auth/register`, `/api/auth/login`, `/api/auth/refresh`, `GET /api/catalog/**`, `GET /api/providers/**`.
- Role rules via `@PreAuthorize` (`hasRole('ADMIN')` etc.). **Ownership checks are required:** a customer can only see their own bookings and addresses, a provider only their own.
- `/internal/**` endpoints are reachable only inside the Docker network and are **not routed** by the gateway. Protect them with a shared `INTERNAL_API_KEY` header.
- CORS: allowed origins come from the `ALLOWED_ORIGINS` environment variable (comma-separated), configured at the gateway only.
- Validate every request body (`@Valid`). Never return entities directly; use DTOs.
- Service-to-service calls use timeouts and handle failure explicitly (return a clear error, never hang).

## 9. Standard API conventions

**Lists:** always paginated.
```json
{ "content": [], "page": 0, "size": 20, "totalElements": 0, "totalPages": 0 }
```
**Error format (all services, via `@RestControllerAdvice`):**
```json
{
  "timestamp": "2026-01-01T10:00:00Z",
  "status": 400,
  "error": "VALIDATION_ERROR",
  "message": "Human readable message",
  "path": "/api/bookings",
  "fieldErrors": [{ "field": "scheduledStart", "message": "must be in the future" }]
}
```
Use proper HTTP codes: 400, 401, 403, 404, 409 (conflict, e.g. booking already accepted), 422, 500.

## 10. Frontend specifications

All apps live under `frontend/`: Vite + React + TS, Tailwind, React Query for server state, an Axios instance with base URL from `VITE_API_URL`, an interceptor that attaches the access token and refreshes it on 401, protected routes by role, Zod form validation, responsive (mobile-first), loading/empty/error states for every data view.

### frontend/customer-web
Pages: Home (categories, search), Service list, Service detail and provider list, Booking form (service, date/time slot, address, description, photos), My bookings (tabs by status), Booking detail (timeline, cancel, review), Profile and addresses, Login/Register.

### frontend/provider-web
Pages: Register/Login, Onboarding (profile, services, documents, availability) with a verification status banner, Dashboard (new requests, upcoming, completed), Job detail with status buttons (on the way, start, complete with OTP), Earnings, Profile and availability settings, Reviews.

### frontend/admin-web
Pages: Login, Dashboard (stats and charts), Provider approvals (view documents, approve/reject), Users (block/unblock), Categories and services CRUD, All bookings (filters, assign/reassign), Reviews moderation (later).

## 11. MVP feature scope (build only this first)

1. Auth with three roles, JWT and refresh tokens
2. Catalog: categories and services (admin managed)
3. Provider registration, document upload, admin approval
4. Customer booking: service, slot, address, description, photos
5. Provider accept/reject and status updates, completion OTP
6. Booking history for all roles
7. Ratings and reviews
8. Basic admin dashboard

### Later (V2)
Cancellation fees, coupons, payments (Razorpay test mode), provider payouts and commission, in-app chat, push notifications (FCM), WebSocket live status, PostGIS nearby search, recurring bookings, calendar view, extra-charge approval flow, dispute handling, analytics, multi-language (English and Tamil).

### Advanced (stretch)
Kafka events and Saga for booking and payment, Redis caching and rate limiting, auto-assignment by distance and rating, live provider tracking, observability (Prometheus, Grafana, tracing).

## 12. Configuration and deployment-readiness rules

These rules keep the project deployable on any platform later.

1. Every backend service has a **Dockerfile** (multi-stage build). Every frontend builds to static files with `npm run build`.
2. **No hardcoded URLs, secrets or credentials.** Everything is read from environment variables.
3. Spring profiles: `dev` and `prod` (`application-dev.yml`, `application-prod.yml`).
4. Server port is read as `server.port=${PORT:<default>}` (defaults in section 5).
5. Actuator health endpoint `/actuator/health` enabled on every service.
6. **Flyway** owns the schema. Hibernate `ddl-auto` must be `validate` (never `update`).
7. Do not store uploaded files on local disk. Use an S3-compatible storage abstraction (MinIO in dev, S3 or R2 in prod).
8. Frontends only talk to the gateway. The gateway URL is `VITE_API_URL`.
9. HTTPS is assumed in production (browsers block HTTP calls from HTTPS pages).
10. Services are stateless and log to stdout.

### Environment variables (`.env.example`)
```
# Database
POSTGRES_HOST=postgres
POSTGRES_PORT=5432
POSTGRES_HOST_PORT=5433
POSTGRES_DB=homeserve
POSTGRES_USER=homeserve
POSTGRES_PASSWORD=change_me

# Security
JWT_SECRET=change_me_to_a_long_random_string
JWT_ACCESS_TTL_MINUTES=15
JWT_REFRESH_TTL_DAYS=7
INTERNAL_API_KEY=change_me
ALLOWED_ORIGINS=http://localhost:5173,http://localhost:5174,http://localhost:5175

# Service URLs (inside docker network)
AUTH_SERVICE_URL=http://auth-service:8081
USER_SERVICE_URL=http://user-service:8082
CATALOG_SERVICE_URL=http://catalog-service:8083
BOOKING_SERVICE_URL=http://booking-service:8084

# Storage
STORAGE_ENDPOINT=http://minio:9000
STORAGE_BUCKET=homeserve-uploads
STORAGE_ACCESS_KEY=minioadmin
STORAGE_SECRET_KEY=minioadmin

# Frontend (each app's own .env)
VITE_API_URL=http://localhost:8080
```
Real `.env` files must be git-ignored. Only `.env.example` is committed.

## 13. Local development

`infrastructure/docker-compose.yml` must start: `postgres` (with `postgres/init.sql` creating the `auth`, `users`, `catalog`, `booking` schemas), `minio`, `redis` (optional at first), the four services and the gateway. The frontends run locally with `npm run dev` (ports 5173, 5174, 5175).

The Docker Postgres container is exposed on host port **5433** (`"${POSTGRES_HOST_PORT:-5433}:5432"`) because a local PostgreSQL 17 already uses 5432. Services running inside Docker still connect to `postgres:5432`. Tools running on the host (IntelliJ, DBeaver, pgAdmin, or a service started locally with Maven) connect to `localhost:5433`. Never map the container to host port 5432.

Goal: `docker compose -f infrastructure/docker-compose.yml up` brings the whole backend up, and `npm run dev` brings up any frontend.

## 14. Coding conventions and Git workflow

- Java: constructor injection (Lombok `@RequiredArgsConstructor`), DTOs as Java `record`s, thin controllers, business logic in services, `@Transactional` on writing service methods, no business logic in entities.
- Naming: REST paths are lowercase plural nouns. Java classes in PascalCase, DB columns in snake_case.
- Never log passwords, tokens or personal data.
- TypeScript: `strict` mode on, no `any`. Components are small and function-based, server state through React Query only, auth state through Zustand.
- **Git:** work on branch `restructure` (later feature branches). **Commit messages are plain, short, human-readable, lowercase**, describing what was done, for example `user service added`, `login api added with jwt`, `solved registration validation issue`, `moved old auth code into backend/auth-service`. **Do not use** prefixes like `feat:` or `fix:`. One logical change per commit. Never use vague messages like `update` or `changes`.
- When finishing a unit of work, **propose the commit message and the exact `git add` / `git commit` commands**, but let me run them. Never use `git add .` blindly, and never commit `.env`, `target/`, `node_modules/` or IDE files.
- Every service README lists its endpoints, env variables and how to run it.

## 15. Testing

- Backend: unit tests (JUnit 5 + Mockito) for service logic, especially the booking state machine. Integration tests with Testcontainers (real Postgres) for repositories and key API flows (register, login, create booking, accept race condition).
- Frontend: Vitest + React Testing Library for forms and critical components. Playwright end-to-end tests later.
- CI (`.github/workflows/ci.yml`): on every push, build and test all services and frontends.
- Minimum bar for each feature: happy path plus main failure cases tested.

## 16. Phased build plan

Complete each phase fully (running and tested) before starting the next.

**Phase 0: Audit and foundation**
- [ ] Audit existing `backend/*` code against this spec (report only, no changes yet)
- [ ] Flatten nested service folders with `git mv` (section 3), fix package names and artifact IDs, make each service build
- [ ] Move any hardcoded secrets to environment variables
- [ ] Create `backend/gateway` and `backend/catalog-service` (Spring Boot, Flyway, Actuator, OpenAPI)
- [ ] `.env.example`, `infrastructure/docker-compose.yml`, `postgres/init.sql`
- [ ] Create the three Vite apps in `frontend/` (Tailwind, Router, React Query, Axios)
- [ ] Every service `/actuator/health` returns UP, also through the gateway
- [ ] CI pipeline running build and tests

**Phase 1: Auth**
- [ ] auth-service: register, login, refresh, logout, change password, admin block/unblock
- [ ] Gateway JWT validation and role-based routing
- [ ] Frontend: login/register pages, auth store, token refresh interceptor, protected routes in all three apps

**Phase 2: Users, catalog and providers**
- [ ] user-service: lazy profile creation, addresses, provider profile, services offered, documents, availability
- [ ] catalog-service: categories and services CRUD, seed data
- [ ] Admin provider approval flow
- [ ] Frontend: customer service browsing and addresses, provider onboarding, admin approvals and catalog management

**Phase 3: Booking core**
- [ ] booking-service: create booking, list, detail, cancel
- [ ] Provider requests list, race-safe accept/reject, status transitions with OTP completion
- [ ] Status history timeline
- [ ] Frontend: booking form, my bookings, provider dashboard and job detail

**Phase 4: Reviews and admin**
- [ ] Reviews and provider rating updates
- [ ] Admin bookings list, manual assignment, stats dashboard
- [ ] Provider earnings summary

**Phase 5: Polish**
- [ ] Validation and error handling pass, pagination everywhere
- [ ] Test coverage on core flows, API docs complete
- [ ] README with setup and screenshots

**Phase 6+: V2 and Advanced features** (section 11), one at a time, starting with Kafka events (`docs/kafka-events.md`), notifications, then payments.

## 17. Documentation to maintain

- `docs/api-spec.md`: keep the endpoint list per service up to date as endpoints are built.
- `docs/architecture.md`: architecture diagram, service responsibilities, key decisions.
- `docs/kafka-events.md`: event names, payloads, producers and consumers (planned events: `UserRegistered`, `ProviderApproved`, `BookingCreated`, `BookingAccepted`, `BookingCompleted`, `ReviewCreated`).

## 18. Definition of done (per feature)

- Works through the UI and through Swagger/Postman
- Validation and error cases handled with the standard error format
- Authorization and ownership checks in place
- Tests written and passing
- Flyway migration included if the schema changed
- Documented (endpoint listed in the service README and `docs/api-spec.md`)
- A proposed plain-English commit message

## 19. Deployment (OPTIONAL: decide later)

The code does not change between options. Only environment variables and DNS change.

### Option A: Vercel or Netlify (frontend) + separate backend host
- Deploy each React app as its own site. In this monorepo, set the root directory to `frontend/customer-web`, `frontend/provider-web` and `frontend/admin-web`, with build command `npm run build` and output directory `dist`.
- Set `VITE_API_URL` to the public HTTPS URL of the gateway.
- Vercel and Netlify cannot run Spring Boot. Host the backend containers on a Docker-friendly platform (Render, Railway, Fly.io or similar) and use a managed free Postgres (Neon, Supabase or similar). Check each provider's current free-tier limits, since they change and often mean sleeping instances and low RAM.
- With 5 JVM services, a free tier may not fit everything. Options: deploy fewer services, limit heap, or merge services temporarily.
- Custom domain: `app.yourdomain.com` points to the frontend, `api.yourdomain.com` points to the gateway. Add the frontend domain to `ALLOWED_ORIGINS`.

### Option B: AWS with a custom domain
- Frontends: S3 + CloudFront with an ACM certificate (CloudFront certificates must be in `us-east-1`), or AWS Amplify.
- Backend: one EC2 instance running `docker compose -f infrastructure/docker-compose.prod.yml up -d`, with Caddy (automatic HTTPS) in front of the gateway. Move to ECS Fargate later if desired.
- Database: Postgres in a container first, then RDS if desired. Uploads go to S3.
- DNS: Route 53 (or any registrar) with `app.`, `admin.`, `provider.` and `api.` records.
- Cost note: new AWS accounts get a Free plan of up to 6 months with up to $200 in credits, whichever runs out first (verify current terms before signing up). Avoid EKS on free credits. Enable MFA on the root user, set a billing budget alert, and never commit access keys.
- CI/CD: GitHub Actions builds images, pushes to ECR or Docker Hub, and deploys over SSH or ECS.

## 20. Instructions for the AI assistant

1. **Read this entire file first.** Do not invent features, services or technologies that are not listed. If something is unclear, ask a short question or state your assumption before continuing.
2. **The repo already has code.** Audit first (section 3). Never delete, overwrite or rewrite existing code without telling me and getting approval. Prefer `git mv` over copy and delete so history is kept.
3. **Work phase by phase** (section 16). Finish and verify the current phase before starting the next. Do not scaffold future phases early.
4. **Keep changes small and runnable.** After each step the project must still build and start. Run the build and tests yourself and fix failures before reporting completion.
5. Follow the architecture rules (section 5): no cross-schema joins, no cross-service foreign keys, DTOs only, Flyway for all schema changes.
6. Follow the security rules (section 8). Never hardcode secrets. Always add ownership checks.
7. Follow the conventions in sections 9 and 14 for error format, naming, structure and commit messages.
8. Write tests with each feature (section 15), especially the booking state machine and the accept race condition.
9. Prefer the dependencies in section 4. Mention any new dependency and why it is needed.
10. When finishing a task, summarize what was built, how to run and test it, the proposed commit message with commands, and the next step.
11. Do not do deployment work unless asked. Just keep the project compatible with section 12.

## 21. Suggested first prompt to give the AI IDE

> Read `PROJECT_DETAILS.md` fully. This repo already contains my earlier code (`backend/auth-service`, `backend/user-service`, `backend/booking-service`, all inside nested folders). **Do not change anything yet.** First, audit the existing code and tell me: (1) Java and Spring Boot versions, (2) what each service currently implements (endpoints, entities, security, config), (3) any hardcoded secrets or credentials, (4) what already matches this spec, what differs, and what is missing. Then propose a step-by-step plan for Phase 0 that reuses existing code wherever possible, including the exact `git mv` commands to flatten the nested folders. Wait for my approval before making any change.
