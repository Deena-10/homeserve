# HomeServe API Specification

This document tracks the endpoints currently implemented in the repository.

Standard JSON error body (returned for `400`, `401`, `403`, `404`, `409`, etc.):

```json
{
  "timestamp": "2026-01-01T00:00:00Z",
  "status": 401,
  "error": "Unauthorized",
  "message": "Authentication required",
  "path": "/api/users/me"
}
```

## Gateway (`http://localhost:8080`)

### Gateway Health & Security Rules

- `GET /actuator/health` -> `200 {"status":"UP"}` (public, CORS enabled for `ALLOWED_ORIGINS`)
- Public routes through gateway: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `GET /api/catalog/**`, `GET /api/providers/**`, `OPTIONS /**`
- `/api/admin/**` requires role `ADMIN`
- All other routed `/api/**` paths require a valid HS256 Bearer JWT (`iss=homeserve-auth`)
- On every request, `gateway` removes any client-supplied `X-User-Id` and `X-User-Role` headers and sets them from validated JWT claims before forwarding (while keeping `Authorization`)
- `/internal/**` is never routed (`404`)

### Configured Route Forwarding

- `auth-service`: `/api/auth/**`, `/api/admin/auth/**`
- `user-service`: `/api/users/**`, `/api/providers/**`, `/api/provider/profile/**`, `/api/provider/services/**`, `/api/provider/documents/**`, `/api/provider/availability/**`, `/api/provider/online/**`, `/api/admin/providers/**`
- `catalog-service`: `/api/catalog/**`, `/api/admin/catalog/**`
- `booking-service`: `/api/bookings/**`, `/api/provider/bookings/**`, `/api/provider/earnings/**`, `/api/admin/bookings/**`, `/api/admin/stats/**`

## auth-service (`8081`)

### Public & Authenticated Auth Endpoints

| Method | Path | Access | Request / Params | Response |
|---|---|---|---|---|
| `POST` | `/api/auth/register` | public | `{ name, email, phone, password (8..72), role (CUSTOMER \| PROVIDER) }` | `201 AuthResponse` |
| `POST` | `/api/auth/login` | public | `{ email, password }` | `200 AuthResponse` |
| `POST` | `/api/auth/refresh` | public | `{ refreshToken }` (rotated; reuse revokes all user tokens) | `200 AuthResponse` |
| `POST` | `/api/auth/logout` | authenticated | `{ refreshToken }` | `204 No Content` |
| `POST` | `/api/auth/change-password` | authenticated | `{ currentPassword, newPassword (8..72) }` | `204 No Content` |

### Admin Auth Endpoints

| Method | Path | Access | Request / Params | Response |
|---|---|---|---|---|
| `GET` | `/api/admin/auth/users` | `ADMIN` | `?role=&status=&q=&page=0&size=20` | `200 PageResponse<UserSummaryResponse>` |
| `PATCH` | `/api/admin/auth/users/{id}/status` | `ADMIN` | `{ status: ACTIVE \| BLOCKED }` | `200 UserSummaryResponse` |

## user-service (`8082`)

### User Profile & Address Endpoints

| Method | Path | Access | Request / Params | Response |
|---|---|---|---|---|
| `GET` | `/api/users/me` | authenticated | Lazily creates profile from JWT claims on first call | `200 UserProfileResponse` |
| `PUT` | `/api/users/me` | authenticated | `{ name (2..120), phone (10-digit Indian mobile, optional), photoUrl (max 500, optional) }` | `200 UserProfileResponse` |
| `GET` | `/api/users/me/addresses` | `CUSTOMER` | Ordered default-first, then `createdAt` | `200 List<AddressResponse>` |
| `POST` | `/api/users/me/addresses` | `CUSTOMER` | `{ label, line1, line2?, city, state, pincode (6 digits), latitude?, longitude?, isDefault }` | `201 AddressResponse` |
| `PUT` | `/api/users/me/addresses/{id}` | `CUSTOMER` (owner) | Same as `POST`; returns `404` if not owned by caller | `200 AddressResponse` |
| `DELETE` | `/api/users/me/addresses/{id}` | `CUSTOMER` (owner) | Deletes owned address (`404` otherwise); promotes another if default | `204 No Content` |

### Internal User Endpoints

| Method | Path | Access | Request / Params | Response |
|---|---|---|---|---|
| `GET` | `/internal/addresses/{id}` | `INTERNAL_API_KEY` | `?userId=<uuid>`; returns `404` if address missing or owned by another user | `200 AddressResponse` |

### Common Infrastructure Endpoints (all four backend services)

| Method | Path | Access | Response | Notes |
|---|---|---|---|---|
| `GET` | `/actuator/health` | public | `200 {"status":"UP"}` | Container healthcheck |
| `GET` | `/v3/api-docs` | `dev` profile only | OpenAPI JSON | Denied in `prod` (`403`) |
| `GET` | `/swagger-ui/index.html` | `dev` profile only | Swagger UI | Denied in `prod` (`403`) |
| Any `/internal/**` | `/internal/**` | `INTERNAL_API_KEY` header only | Service-specific | Rejects JWT-only calls with `401` |
| Any unimplemented route | `/**` | denied / `403` | `401` or `403` JSON error | `catalog-service`, `booking-service`, and Module 4+ routes deny until implemented |
