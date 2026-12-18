# user-service

User and provider profile service for HomeServe. Owns customer profiles, addresses, provider onboarding profiles, offered services, S3 verification documents, weekly availability, and verification reviews.

- Port: `8082` (override with `PORT`)
- Schema: `users`

## Endpoints (current)

- `GET /api/users/me` - Lazily create or fetch own user profile (authenticated)
- `PUT /api/users/me` - Update own name, phone, and photo URL (authenticated)
- `GET /api/users/me/addresses` - List caller's saved addresses (`CUSTOMER`)
- `POST /api/users/me/addresses` - Create address; first becomes default (`CUSTOMER`)
- `PUT /api/users/me/addresses/{id}` - Update owned address or switch default (`CUSTOMER`)
- `DELETE /api/users/me/addresses/{id}` - Delete owned address; promotes another if default (`CUSTOMER`)
- `GET /api/provider/profile`, `POST /api/provider/profile`, `PUT /api/provider/profile` - Provider onboarding profile (`PROVIDER`)
- `PUT /api/provider/services` - Replace offered services after validating against `catalog-service` (`PROVIDER`)
- `POST /api/provider/documents`, `GET /api/provider/documents`, `GET /api/provider/documents/{docId}/file`, `DELETE /api/provider/documents/{docId}` - Upload (PDF/JPEG/PNG, max 5 MB), list, stream, and delete (`PENDING`/`REJECTED` only) own verification documents (`PROVIDER`)
- `PUT /api/provider/availability` - Replace weekly availability slots (`PROVIDER`)
- `POST /api/provider/verification/resubmit` - Resubmit rejected profile for review after meeting checklist requirements (`PROVIDER`)
- `PATCH /api/provider/online` - Toggle online flag once `APPROVED` (`PROVIDER`)
- `GET /api/admin/providers`, `GET /api/admin/providers/stats`, `GET /api/admin/providers/{id}`, `GET /api/admin/providers/{id}/documents/{docId}/file`, `PATCH /api/admin/providers/{id}/verification` - Admin provider review (with filters, status counts, resolved service names, `resubmitted` flag, and verification history timeline), document streaming, and verification decision (returns all `unmetRequirements` in `422`) (`ADMIN`)
- `GET /api/providers`, `GET /api/providers/{id}` - Public search and detail for `APPROVED` providers only (with resolved service names)
- `GET /internal/addresses/{id}?userId=<uuid>` - Internal address lookup for `booking-service` (`X-Internal-Api-Key`)
- `GET /internal/users/{id}` - Internal user profile lookup for `booking-service` (`X-Internal-Api-Key`)
- `GET /internal/providers/{id}` - Internal provider summary lookup by profile ID or `userId` (`X-Internal-Api-Key`)
- `PATCH /internal/providers/{id}/rating` - Internal rating average/count update for `booking-service` (`X-Internal-Api-Key`)
- `GET /actuator/health` - Service health status (`UP`)
- `GET /swagger-ui/index.html` - OpenAPI UI (enabled in `dev` profile only)

## Environment Variables

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `8082` | HTTP server port |
| `SPRING_PROFILES_ACTIVE` | `dev` | Active Spring profile (`dev` or `prod`) |
| `POSTGRES_HOST` | `localhost` | PostgreSQL host |
| `POSTGRES_PORT` | `5433` | PostgreSQL port |
| `POSTGRES_DB` | `homeserve` | PostgreSQL database name |
| `POSTGRES_USER` | `homeserve` | PostgreSQL username |
| `POSTGRES_PASSWORD` | `change_me` (dev), required in `prod` | PostgreSQL password |
| `JWT_SECRET` | dev default, required in `prod` | HS256 signing secret (min 32 bytes) |
| `INTERNAL_API_KEY` | dev default, required in `prod` | Shared key for `/internal/**` |
| `CATALOG_SERVICE_URL` | `http://localhost:8083` (dev), required in `prod` | Base URL for `catalog-service` internal lookups |
| `STORAGE_PROVIDER` | `s3` | Document storage backend (`s3` or `in-memory`) |
| `STORAGE_ENDPOINT` | `http://localhost:9000` (dev), required in `prod` | S3-compatible endpoint (RustFS in Docker Compose) |
| `STORAGE_BUCKET` | `homeserve-uploads` (dev), required in `prod` | Private bucket for provider documents |
| `STORAGE_ACCESS_KEY` | dev default, required in `prod` | S3 access key |
| `STORAGE_SECRET_KEY` | dev default, required in `prod` | S3 secret key |
| `STORAGE_REGION` | `us-east-1` | S3 region |
| `PROVIDER_MAX_DOCUMENTS` | `10` | Maximum uploaded documents per provider |
| `PROVIDER_MAX_FILE_BYTES` | `5242880` | Maximum document file size in bytes (5 MB) |

## How to Run

Start PostgreSQL on `localhost:5433` (database `homeserve`), then run:

```powershell
.\mvnw.cmd spring-boot:run
```

Or build and run with Docker:

```powershell
docker build -t homeserve/user-service .
docker run -p 8082:8082 -e POSTGRES_HOST=host.docker.internal homeserve/user-service
```

## How to Test

Requires Docker running for Testcontainers PostgreSQL:

```powershell
.\mvnw.cmd test
```
