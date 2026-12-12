# HomeServe API Specification

This document tracks the endpoints currently implemented in the repository.

## Gateway (`http://localhost:8080`)

### Gateway Health

| Method | Path | Access | Response | Notes |
|---|---|---|---|---|
| `GET` | `/actuator/health` | public | `200 {"status":"UP"}` | CORS enabled for `ALLOWED_ORIGINS` |

### Configured Route Forwarding

All `/api/**` routes below are forwarded by the gateway when active. `/internal/**` is never routed by the gateway.

- `auth-service`: `/api/auth/**`, `/api/admin/auth/**`
- `user-service`: `/api/users/**`, `/api/providers/**`, `/api/provider/profile/**`, `/api/provider/services/**`, `/api/provider/documents/**`, `/api/provider/availability/**`, `/api/provider/online/**`, `/api/admin/providers/**`
- `catalog-service`: `/api/catalog/**`, `/api/admin/catalog/**`
- `booking-service`: `/api/bookings/**`, `/api/provider/bookings/**`, `/api/provider/earnings/**`, `/api/admin/bookings/**`, `/api/admin/stats/**`

## Backend Services (Phase 0 Baseline)

Currently implemented in `auth-service` (`8081`), `user-service` (`8082`), `catalog-service` (`8083`), and `booking-service` (`8084`):

| Method | Path | Access | Response | Notes |
|---|---|---|---|---|
| `GET` | `/actuator/health` | public | `200 {"status":"UP"}` | Also exposed as container healthcheck |
| `GET` | `/v3/api-docs` | `dev` profile only | OpenAPI JSON | Denied in `prod` (`403`) |
| `GET` | `/swagger-ui/index.html` | `dev` profile only | Swagger UI | Denied in `prod` (`403`) |
| Any other path | `/**` | denied | `403 Forbidden` | Health-only security baseline until Module 1+ |
