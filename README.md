# HomeServe

HomeServe is a multi-role home service marketplace platform where customers book home services (electrical, plumbing, painting, cleaning, carpentry, AC repair, pest control), providers accept and fulfill jobs, and administrators manage the service catalog, provider verification, and platform operations.

- Region: India (primary target: Tamil Nadu)
- Currency: INR
- Timezone: Asia/Kolkata (timestamps stored in UTC as `TIMESTAMPTZ`)

## Roles

| Role | Responsibility | Client App |
|---|---|---|
| `CUSTOMER` | Browse catalog, manage addresses, book services, track jobs, submit reviews | `frontend/customer-web` |
| `PROVIDER` | Onboard with verification documents, configure offered services and availability, accept/complete jobs, view earnings | `frontend/provider-web` |
| `ADMIN` | Approve/reject providers, manage categories and services, monitor/assign bookings, block/unblock users | `frontend/admin-web` |

## Architecture

HomeServe uses a capability-based microservices architecture behind a single API Gateway. Frontends communicate exclusively with the gateway; services do not share database schemas or define cross-service foreign keys.

```text
React Apps: customer-web (:5173) | provider-web (:5174) | admin-web (:5175)
                                    |
                                  HTTPS/REST
                                    |
                     API Gateway (Spring Cloud Gateway :8080)
                                    |
     +-------------------+-------------------+-------------------+
     |                   |                   |                   |
auth-service        user-service      catalog-service     booking-service
   (:8081)             (:8082)             (:8083)             (:8084)
     |                   |                   |                   |
     +-------------------+-------------------+-------------------+
                                    |
          PostgreSQL 17 (schemas: auth, users, catalog, booking)
```

### Services

| Service | Port | Schema | Ownership |
|---|---|---|---|
| `gateway` | 8080 | none | Routing, CORS, JWT validation, `X-User-Id` and `X-User-Role` header propagation |
| `auth-service` | 8081 | `auth` | Credentials, roles, account status, BCrypt password hashing, JWT and refresh token rotation |
| `user-service` | 8082 | `users` | Lazy user profiles, customer addresses, provider profiles, offered services, verification documents, availability |
| `catalog-service` | 8083 | `catalog` | Service categories and service definitions (`FIXED`, `HOURLY`, `PER_SQFT`, `QUOTE`) |
| `booking-service` | 8084 | `booking` | Bookings with price/address snapshots, status history, problem images, completion OTP, reviews |

### Architectural Constraints

- **Database isolation:** Single PostgreSQL 17 instance with one dedicated schema per service (`auth`, `users`, `catalog`, `booking`). Cross-service references use plain `UUID` columns without foreign keys or cross-schema joins.
- **Snapshot integrity:** Bookings persist service name, pricing metadata, and address snapshots at booking time so later catalog or profile edits do not alter historical records.
- **Stateless services:** No local HTTP session state and no local disk persistence for uploads; documents and booking photos use an S3-compatible object store (MinIO locally).
- **Synchronous MVP integration:** Services communicate over REST (`WebClient`) for internal lookups (`/internal/**`, secured with `INTERNAL_API_KEY` and blocked at the gateway). Asynchronous Kafka events (`notification-service`) and Razorpay payments (`payment-service`) are scoped for post-MVP phases.
- **Schema governance:** Flyway manages all schema changes (`ddl-auto: validate` in Hibernate).

## Tech Stack

- **Backend:** Java 21 (Eclipse Temurin), Spring Boot 3.5.x, Spring Cloud Gateway, Spring Security (JWT + BCrypt), Spring Data JPA, Spring Validation, Spring Boot Actuator, Flyway, Lombok, MapStruct, springdoc-openapi
- **Frontend:** React 18, TypeScript (strict mode), Vite, Tailwind CSS, shadcn/ui, React Router, TanStack Query, Axios, React Hook Form, Zod, Zustand
- **Data and Storage:** PostgreSQL 17, MinIO (S3-compatible object storage), Redis and Apache Kafka (post-MVP)
- **Testing and Tooling:** JUnit 5, Mockito, Testcontainers (PostgreSQL), Vitest, React Testing Library, ESLint, Prettier, Docker, Docker Compose, GitHub Actions

## Repository Structure

```text
homeserve/
|-- backend/
|   |-- gateway/
|   |-- auth-service/
|   |-- user-service/
|   |-- catalog-service/
|   `-- booking-service/
|-- frontend/
|   |-- customer-web/
|   |-- provider-web/
|   `-- admin-web/
|-- infrastructure/
|   |-- docker-compose.yml
|   |-- docker-compose.prod.yml
|   `-- postgres/
|       `-- init.sql
|-- docs/
|-- .github/
|   `-- workflows/
`-- .env.example
```

## Current Status

Modules 0 through 7 are complete on branch `restructure`.

- Completed: Phase 0 foundation; Module 1 authentication, HS256 JWT + refresh token rotation, gateway JWT validation/header relay, and frontend auth flows across `customer-web`, `provider-web`, and `admin-web`; Module 2 lazy user profile creation, customer addresses with single default management, and `customer-web` profile/address pages; Module 3 service catalog with 7 seeded categories, sample services, public search/detail in `customer-web`, and admin category/service CRUD in `admin-web`; Module 4 provider onboarding, S3 document verification via `rustfs/rustfs:1.0.7`, admin provider verification in `admin-web`, and approved provider listings in `customer-web`; Module 5 booking creation in `booking-service` and `customer-web` with service/price/address snapshots, completion OTP hashing, cancel, problem photos, and recent services; Module 6 provider job fulfilment with redacted requests, atomic race-safe accept, overlap detection, OTP completion, scheduled request expiry, job history, and recent customers in `provider-web`; Module 7 immutable invoices with Print / Save as PDF, customer booking reviews, provider reviews view, and atomic provider rating aggregation.
- Next: Module 8 admin operations and earnings.

## Local Development

### Prerequisites

- JDK 21 (Eclipse Temurin, `JAVA_HOME` configured)
- Maven 3.10+ (or per-service `./mvnw` / `mvnw.cmd` wrappers)
- Node.js 24+ and npm
- Docker with Docker Compose

### Port Allocation

Docker Compose maps the PostgreSQL container to host port `5433` (`POSTGRES_HOST_PORT=5433`) to avoid colliding with a local PostgreSQL installation on `5432`. Services running inside the Docker network connect to `postgres:5432`; tools and services running directly on the host connect to `localhost:5433`.

### Running Locally (Target Workflow)

Once the Phase 0 foundation services and infrastructure files are in place:

1. Copy environment variables:

   ```powershell
   Copy-Item .env.example .env
   ```

2. Start the backend infrastructure and services:

   ```powershell
   docker compose -f infrastructure/docker-compose.yml up --build
   ```

3. Start any frontend application locally:

   ```powershell
   cd frontend/customer-web
   npm install
   npm run dev
   ```

4. Verify a backend service build and test suite:

   ```powershell
   cd backend/auth-service
   .\mvnw.cmd test
   ```

## Author

Deenadhayalan M
