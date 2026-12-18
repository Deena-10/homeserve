# booking-service

Booking lifecycle, invoice, and review service for HomeServe. Owns bookings, service/price/address snapshots (`JSONB`), status history, problem photos in S3, completion OTP verification, participant invoices, and customer reviews.

- Port: `8084` (override with `PORT`)
- Schema: `booking`

## Endpoints (current)

- `POST /api/bookings` - Create booking with service and address snapshots and hashed completion OTP (`CUSTOMER`)
- `GET /api/bookings/my` - Paginated bookings for caller filtered by optional status list (`CUSTOMER`, `PROVIDER`)
- `GET /api/bookings/{id}` - Booking detail, status timeline, images, and customer-only completion OTP (`CUSTOMER`, assigned `PROVIDER`, `ADMIN`)
- `POST /api/bookings/{id}/cancel` - Cancel booking with reason (`CUSTOMER`, assigned `PROVIDER`)
- `POST /api/bookings/{id}/images`, `GET /api/bookings/{id}/images/{imageId}/file`, `DELETE /api/bookings/{id}/images/{imageId}` - Upload (PDF/JPEG/PNG, max 5 MB, max 5 per booking), stream, and delete (`REQUESTED`/`ACCEPTED` only) booking photos
- `GET /api/bookings/{id}/invoice` - Immutable participant invoice (`HS-<year>-<6 digits>`, `Pay on service`) (`CUSTOMER` owner, assigned `PROVIDER`)
- `POST /api/bookings/{id}/review`, `GET /api/bookings/{id}/review` - Submit single rating (1..5) after completion and sync `user-service` rating
- `GET /api/provider/bookings/requests` - Redacted open requests matching approved/online provider service and city (`PROVIDER`)
- `POST /api/provider/bookings/{id}/accept`, `POST /api/provider/bookings/{id}/reject` - Atomic race-safe accept (with overlap check) or reject (`PROVIDER`)
- `POST /api/provider/bookings/{id}/status` - Transition to `PROVIDER_ON_THE_WAY`, `IN_PROGRESS`, or `COMPLETED` (OTP verified; auto-creates invoice) (`PROVIDER`)
- `GET /api/provider/bookings/recent-customers` - Distinct customers served on completed jobs (`PROVIDER`)
- `GET /api/provider/reviews` - Provider's customer reviews (`PROVIDER`)
- `GET /api/provider/earnings` - Provider billed earnings summary grouped by day, week, or month (`PROVIDER`)
- `GET /api/admin/bookings`, `GET /api/admin/bookings/{id}`, `PATCH /api/admin/bookings/{id}/assign`, `POST /api/admin/bookings/{id}/cancel`, `GET /api/admin/stats/bookings` - Admin booking search, detail, provider assignment/reassignment, cancellation, and statistics (`ADMIN`)
- `GET /actuator/health` - Service health status (`UP`)
- `GET /swagger-ui/index.html` - OpenAPI UI (enabled in `dev` profile only)

## Environment Variables

| Variable | Default (dev) | Purpose |
|---|---|---|
| `PORT` | `8084` | HTTP server port |
| `SPRING_PROFILES_ACTIVE` | `dev` | Active Spring profile (`dev` or `prod`) |
| `POSTGRES_HOST` | `localhost` | PostgreSQL host |
| `POSTGRES_PORT` | `5433` | PostgreSQL port |
| `POSTGRES_DB` | `homeserve` | PostgreSQL database name |
| `POSTGRES_USER` | `homeserve` | PostgreSQL username |
| `POSTGRES_PASSWORD` | `change_me` (no default in `prod`) | PostgreSQL password |
| `JWT_SECRET` | dev fake secret (no default in `prod`) | HS256 JWT validation secret |
| `OTP_SECRET` | dev fake secret (no default in `prod`) | Secret used for completion OTP derivation |
| `INTERNAL_API_KEY` | dev fake key (no default in `prod`) | Shared key for internal calls |
| `CATALOG_SERVICE_URL` | `http://localhost:8083` (no default in `prod`) | Base URL for `catalog-service` |
| `USER_SERVICE_URL` | `http://localhost:8082` (no default in `prod`) | Base URL for `user-service` |
| `AUTH_SERVICE_URL` | `http://localhost:8081` (no default in `prod`) | Base URL for `auth-service` |
| `STORAGE_PROVIDER` | `in-memory` (dev), `s3` (compose/prod) | Problem photo storage backend |
| `STORAGE_ENDPOINT` | `http://localhost:9000` (no default in `prod`) | S3-compatible endpoint (RustFS in compose) |
| `STORAGE_BUCKET` | `homeserve-uploads` (no default in `prod`) | Private S3 bucket |
| `STORAGE_ACCESS_KEY` | dev fake key (no default in `prod`) | S3 access key |
| `STORAGE_SECRET_KEY` | dev fake key (no default in `prod`) | S3 secret key |
| `STORAGE_REGION` | `us-east-1` | S3 region |
| `BOOKING_MAX_IMAGES` | `5` | Maximum photos per booking |
| `BOOKING_MAX_FILE_BYTES` | `5242880` | Maximum photo size in bytes (5 MB) |
| `BOOKING_OTP_MAX_ATTEMPTS` | `5` | Max wrong OTP attempts before blocking completion |
| `BOOKING_REQUEST_EXPIRY_MINUTES` | `60` | Minutes before unaccepted `REQUESTED` bookings expire |
| `BOOKING_EXPIRY_CHECK_INTERVAL_MS` | `60000` | Expiry scheduler fixed delay in milliseconds |
| `BOOKING_TAX_PERCENT` | `0` | Invoice tax percentage (default 0) |

## How to Run

Start PostgreSQL on `localhost:5433` (database `homeserve`), then run:

```powershell
.\mvnw.cmd spring-boot:run
```

Or build and run with Docker:

```powershell
docker build -t homeserve/booking-service .
docker run -p 8084:8084 -e POSTGRES_HOST=host.docker.internal homeserve/booking-service
```

## How to Test

Requires Docker running for Testcontainers PostgreSQL:

```powershell
.\mvnw.cmd test
```
