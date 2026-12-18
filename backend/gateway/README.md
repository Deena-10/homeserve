# gateway

Reactive API Gateway for HomeServe built with Spring Cloud Gateway WebFlux. Validates HS256 JWTs (`iss=homeserve-auth`), strips client-supplied `X-User-Id`, `X-User-Role`, `X-Forwarded-For`, and `Forwarded` headers, sets identity headers from validated claims and `X-Forwarded-For` from the real socket remote address, enforces route authorization and CORS, returns standard JSON error bodies without stack traces, and never routes `/internal/**`.

- Port: `8080` (override with `PORT`)
- Schema: none

## Endpoints and Routes (current)

- `GET /actuator/health` - Gateway health status (`UP`)
- `/api/auth/**`, `/api/admin/auth/**` -> `auth-service`
- `/api/users/**`, `/api/providers/**`, `/api/provider/profile/**`, `/api/provider/services/**`, `/api/provider/documents/**`, `/api/provider/availability/**`, `/api/provider/verification/**`, `/api/provider/online/**`, `/api/admin/providers/**` -> `user-service`
- `/api/catalog/**`, `/api/admin/catalog/**` -> `catalog-service`
- `/api/bookings/**`, `/api/provider/bookings/**`, `/api/provider/earnings/**`, `/api/admin/bookings/**`, `/api/admin/stats/**` -> `booking-service`

## Security Rules

- Public: `GET /actuator/health/**`, `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `GET /api/catalog/**`, `GET /api/providers/**`, `OPTIONS /**`
- `ADMIN` only: `/api/admin/**`
- All other matched `/api/**` routes require a valid JWT
- `/internal/**` is unrouted (`404`)

## Environment Variables

| Variable | Default (dev) | Purpose |
|---|---|---|
| `PORT` | `8080` | HTTP server port |
| `SPRING_PROFILES_ACTIVE` | `dev` | Active Spring profile (`dev` or `prod`) |
| `AUTH_SERVICE_URL` | `http://localhost:8081` (no default in `prod`) | Upstream URL for `auth-service` |
| `USER_SERVICE_URL` | `http://localhost:8082` (no default in `prod`) | Upstream URL for `user-service` |
| `CATALOG_SERVICE_URL` | `http://localhost:8083` (no default in `prod`) | Upstream URL for `catalog-service` |
| `BOOKING_SERVICE_URL` | `http://localhost:8084` (no default in `prod`) | Upstream URL for `booking-service` |
| `ALLOWED_ORIGINS` | `http://localhost:5173,http://localhost:5174,http://localhost:5175` (no default in `prod`) | Comma-separated CORS allowed origins |
| `JWT_SECRET` | dev fake secret >= 32 chars (no default in `prod`) | HS256 JWT validation secret |

## How to Run

```powershell
.\mvnw.cmd spring-boot:run
```

Or build and run with Docker:

```powershell
docker build -t homeserve/gateway .
docker run -p 8080:8080 homeserve/gateway
```

## How to Test

```powershell
.\mvnw.cmd test
```
