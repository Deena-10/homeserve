# gateway

Reactive API Gateway for HomeServe built with Spring Cloud Gateway WebFlux. Routes external `/api/**` traffic to backend services and enforces CORS. Does not expose `/internal/**`.

- Port: `8080` (override with `PORT`)
- Schema: none

## Endpoints and Routes (current)

- `GET /actuator/health` - Gateway health status (`UP`)
- `/api/auth/**`, `/api/admin/auth/**` -> `auth-service`
- `/api/users/**`, `/api/providers/**`, `/api/provider/profile/**`, `/api/provider/services/**`, `/api/provider/documents/**`, `/api/provider/availability/**`, `/api/provider/online/**`, `/api/admin/providers/**` -> `user-service`
- `/api/catalog/**`, `/api/admin/catalog/**` -> `catalog-service`
- `/api/bookings/**`, `/api/provider/bookings/**`, `/api/provider/earnings/**`, `/api/admin/bookings/**`, `/api/admin/stats/**` -> `booking-service`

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
