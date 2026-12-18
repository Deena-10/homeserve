# auth-service

Authentication and account status service for HomeServe. Owns user login credentials (`auth_users`), roles (`CUSTOMER`, `PROVIDER`, `ADMIN`), HS256 JWT issuance, SHA-256 hashed refresh token rotation, seed admin bootstrap, and admin user management.

- Port: `8081` (override with `PORT`)
- Schema: `auth`

## Endpoints (current)

- `GET /actuator/health` - Service health status (`UP`)
- `GET /swagger-ui/index.html` - OpenAPI UI (enabled in `dev` profile only)
- `POST /api/auth/register` - Register `CUSTOMER` or `PROVIDER` (`ADMIN` forbidden; rate-limited `429`)
- `POST /api/auth/login` - Authenticate active user and issue access + refresh tokens (rate-limited by IP and email `429`)
- `POST /api/auth/refresh` - Rotate refresh token (revoked token reuse revokes all active tokens; rate-limited `429`)
- `POST /api/auth/logout` - Revoke submitted refresh token (authenticated)
- `POST /api/auth/change-password` - Update BCrypt password and revoke active refresh tokens (authenticated)
- `GET /api/admin/auth/users` - Paginated user search (`ADMIN` only, max size 100)
- `PATCH /api/admin/auth/users/{id}/status` - Block or activate user with optional reason (`ADMIN` only; cannot block self or another `ADMIN`; blocking revokes refresh tokens)
- `GET /api/admin/auth/stats` - Account counts by role and status (`ADMIN` only)
- `GET /internal/users/{id}` - Lookup registered user name/email/phone for `booking-service` (`X-Internal-Api-Key`)

## Environment Variables

| Variable | Default (dev) | Purpose |
|---|---|---|
| `PORT` | `8081` | HTTP server port |
| `SPRING_PROFILES_ACTIVE` | `dev` | Active Spring profile (`dev` or `prod`) |
| `POSTGRES_HOST` | `localhost` | PostgreSQL host |
| `POSTGRES_PORT` | `5433` | PostgreSQL port |
| `POSTGRES_DB` | `homeserve` | PostgreSQL database name |
| `POSTGRES_USER` | `homeserve` | PostgreSQL username |
| `POSTGRES_PASSWORD` | `change_me` (no default in `prod`) | PostgreSQL password |
| `JWT_SECRET` | dev fake secret >= 32 chars (no default in `prod`) | HS256 JWT signing secret |
| `JWT_ACCESS_TTL_MINUTES` | `15` | Access token lifetime in minutes |
| `JWT_REFRESH_TTL_DAYS` | `7` | Refresh token lifetime in days |
| `INTERNAL_API_KEY` | dev fake key (no default in `prod`) | Header secret for `/internal/**` |
| `ADMIN_EMAIL` | `admin@homeserve.local` (no default in `prod`) | Seed admin email |
| `ADMIN_PASSWORD` | dev fake password (no default in `prod`) | Seed admin password |
| `AUTH_RATE_LIMIT_ENABLED` | `true` | Enable in-memory sliding-window rate limiter |
| `AUTH_RATE_LIMIT_WINDOW_SECONDS` | `60` | Rate-limit sliding window duration |
| `AUTH_RATE_LIMIT_IP_MAX` | `60` | Maximum requests per IP within window |
| `AUTH_RATE_LIMIT_EMAIL_MAX` | `10` | Maximum requests per email within window |

## How to Run

Start PostgreSQL on `localhost:5433` (database `homeserve`), then run:

```powershell
.\mvnw.cmd spring-boot:run
```

Or build and run with Docker:

```powershell
docker build -t homeserve/auth-service .
docker run -p 8081:8081 -e POSTGRES_HOST=host.docker.internal homeserve/auth-service
```

## How to Test

Requires Docker running for Testcontainers PostgreSQL:

```powershell
.\mvnw.cmd test
```
