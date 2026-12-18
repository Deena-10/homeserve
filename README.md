# HomeServe

HomeServe is a multi-role home service marketplace platform where customers browse and book home services (electrical, plumbing, painting, cleaning, carpentry, AC repair, pest control), providers verify their profiles and fulfill jobs, and administrators operate the catalog, provider approvals, bookings, and users.

- Region: India (primary target: Tamil Nadu)
- Currency: INR
- Timezone: Asia/Kolkata (timestamps stored in UTC as `TIMESTAMPTZ`)

## MVP Features by Role

- Customer (`frontend/customer-web`, port `5173`):
  - Register, login, refresh rotation, logout, and change password
  - Manage profile and saved addresses (single default enforced in PostgreSQL)
  - Browse active categories, search services, inspect verified providers with ratings
  - Book services with problem photos (uploaded to S3, deletable while `REQUESTED` or `ACCEPTED`), view completion OTP, track status timeline, cancel with reason
  - Print / save snapshot invoices (`Pay on service`) and submit one 1-5 star review per completed booking

- Provider (`frontend/provider-web`, port `5174`):
  - Register, complete onboarding (profile, offered catalog services, weekly availability, PDF/JPEG/PNG verification document uploads), view live approval checklist, resubmit after rejection, toggle online status
  - View redacted open requests matching city and offered services, accept atomically (race-safe with overlap checks), reject, update progress, complete jobs using the customer's 6-digit OTP
  - View job history, recent customers, customer reviews, billed earnings summary with day/week/month grouping, printable invoices, and My Profile / change password

- Admin (`frontend/admin-web`, port `5175`):
  - Dashboard overview with booking, provider, and user summary cards plus analytics charts
  - Category and service CRUD with soft deactivation
  - Provider verification review queue with completeness checklist, document download, and audit timeline
  - Bookings management with search/filters, detail view, eligible-provider assignment/reassignment, and cancellation
  - User account management with role/status filtering and block/unblock controls (protecting admin accounts and self)

## Architecture

Frontends talk exclusively to the Spring Cloud Gateway (`:8080`). Backend services never share database schemas or define cross-service foreign keys; internal lookups (`/internal/**`) are never routed by the gateway and require `X-Internal-Api-Key`.

```text
React Apps: customer-web (:5173) | provider-web (:5174) | admin-web (:5175)
                                    |
                                 HTTP/REST
                                    |
                     API Gateway (WebFlux :8080)
                                    |
     +-------------------+-------------------+-------------------+
     |                   |                   |                   |
auth-service        user-service      catalog-service     booking-service
   (:8081)             (:8082)             (:8083)             (:8084)
     |                   |                   |                   |
     +-------------------+-------------------+-------------------+
             |                                       |
 PostgreSQL 17 (127.0.0.1:5433)            RustFS S3 (:9000 internal)
 schemas: auth, users, catalog, booking    private bucket: homeserve-uploads
```

Detailed references:

- API contracts: [docs/api-spec.md](docs/api-spec.md)
- Architecture, production env vars, and known limitations: [docs/architecture.md](docs/architecture.md)
- Postman collection and environment: [docs/postman/README.md](docs/postman/README.md)
- Helper scripts: [scripts/README.md](scripts/README.md)

## Tech Stack

- Backend: Java 21, Spring Boot 3.5.x, Spring Cloud Gateway (WebFlux), Spring Security OAuth2 Resource Server (HS256 JWT + BCrypt), Spring Data JPA, Flyway, AWS SDK S3 v2 (`RestClient` for internal HTTP)
- Frontend: React 18, TypeScript (strict), Vite, Tailwind CSS, React Router, TanStack Query, Axios, React Hook Form, Zod, Zustand, Recharts (`admin-web`)
- Data & Storage: PostgreSQL 17, RustFS (`rustfs/rustfs:1.0.7`)
- Testing: JUnit 5, Mockito, Testcontainers (PostgreSQL), Vitest, React Testing Library, Playwright (`frontend/e2e`), GitHub Actions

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
|   |-- admin-web/
|   `-- e2e/
|-- infrastructure/
|   |-- docker-compose.yml
|   `-- postgres/init.sql
|-- docs/
|   |-- api-spec.md
|   |-- architecture.md
|   `-- postman/
`-- scripts/
```

## Running Locally

Prerequisites: JDK 21, Node.js 24+, Docker with Docker Compose.

1. Create local `.env` from `.env.example` and populate generated dev values (`JWT_SECRET`, `OTP_SECRET`, `INTERNAL_API_KEY`, `POSTGRES_PASSWORD`, `STORAGE_*`, `ADMIN_*`):

   ```powershell
   Copy-Item .env.example .env
   ```

2. Build and start the backend stack (wait until healthy):

   ```powershell
   docker compose --env-file .env -f infrastructure/docker-compose.yml up -d --build --wait
   ```

3. Seed demo accounts (optional `-WithBookings` creates sample Coimbatore address, completed booking with invoice/review, and open request):

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\seed-demo-data.ps1 -WithBookings
   ```

   Demo credentials (local dev only):
   - Customers: `customer1@example.com`, `customer2@example.com` (password: `DemoPass123!`)
   - Providers: `provider1@example.com`, `provider2@example.com` (password: `DemoPass123!`)
   - Admin: `ADMIN_EMAIL` / `ADMIN_PASSWORD` from your local `.env`

4. Install and start the three frontend dev servers in separate terminals:

   ```powershell
   cd frontend/customer-web; npm install; npm run dev
   cd frontend/provider-web; npm install; npm run dev
   cd frontend/admin-web; npm install; npm run dev
   ```

5. Stop the Docker Compose stack (keep database and RustFS volumes):

   ```powershell
   docker compose --env-file .env -f infrastructure/docker-compose.yml down
   ```

## Running Tests and Verification

- Backend unit & Testcontainers integration suites (run in each of `gateway`, `auth-service`, `user-service`, `catalog-service`, `booking-service`):

  ```powershell
  .\mvnw.cmd test -B
  ```

- Frontend checks (run in each of `customer-web`, `provider-web`, `admin-web`):

  ```powershell
  npm run format:check
  npm run lint
  npm run build
  npm test
  ```

- Fail-fast `prod` configuration check:

  ```powershell
  powershell -ExecutionPolicy Bypass -File .\scripts\check-prod-config.ps1
  ```

- Live end-to-end gateway smoke test (stack running):

  ```powershell
  powershell -ExecutionPolicy Bypass -File .\scripts\smoke-test.ps1
  ```

- Playwright browser E2E suite (compose stack + demo seed running; starts/reuses the three dev servers):

  ```powershell
  cd frontend/e2e
  npm install
  npx playwright install chromium
  npm run e2e
  ```
