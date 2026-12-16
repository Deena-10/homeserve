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
| `GET` | `/internal/providers/{id}` | `INTERNAL_API_KEY` | Provider lookup by profile ID | `200 InternalProviderResponse` |

### Provider Onboarding Endpoints

| Method | Path | Access | Request / Params | Response |
|---|---|---|---|---|
| `GET` | `/api/provider/profile` | `PROVIDER` | Fetch own provider profile (`404` before onboarding starts) | `200 ProviderProfileResponse` |
| `POST` | `/api/provider/profile` | `PROVIDER` | `{ displayName, bio?, experienceYears, city, serviceRadiusKm, latitude?, longitude? }` | `201 ProviderProfileResponse` (`409` if already created) |
| `PUT` | `/api/provider/profile` | `PROVIDER` | Same as `POST` | `200 ProviderProfileResponse` |
| `PUT` | `/api/provider/services` | `PROVIDER` | `{ items: [{ serviceId, customPrice? }] }` (verified active via `catalog-service`) | `200 List<ProviderServiceDto>` |
| `POST` | `/api/provider/documents` | `PROVIDER` | `multipart/form-data`: `docType` (`ID_PROOF` \| `ADDRESS_PROOF` \| `CERTIFICATE` \| `PHOTO`), `file` (PDF/JPEG/PNG by magic bytes, max 5 MB, max 10 docs) | `201 ProviderDocumentDto` |
| `GET` | `/api/provider/documents` | `PROVIDER` | List own uploaded documents | `200 List<ProviderDocumentDto>` |
| `GET` | `/api/provider/documents/{docId}/file` | `PROVIDER` (owner) | Streams document bytes (`Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`) | `200 byte[]` |
| `DELETE` | `/api/provider/documents/{docId}` | `PROVIDER` (owner) | Delete own document (`PENDING` or `REJECTED` only; `409` if `APPROVED`/`SUSPENDED`) | `204 No Content` |
| `PUT` | `/api/provider/availability` | `PROVIDER` | `{ slots: [{ dayOfWeek (1..7), startTime, endTime }] }` (`409` if `APPROVED`/`SUSPENDED`) | `200 List<ProviderAvailabilitySlotDto>` |
| `POST` | `/api/provider/verification/resubmit` | `PROVIDER` | Resubmit after `REJECTED` (`422` `unmetRequirements` if incomplete, `409` `"Contact support"` if `SUSPENDED`) | `200 ProviderProfileResponse` |
| `PATCH` | `/api/provider/online` | `PROVIDER` | `{ online }` (`422` until `verificationStatus == APPROVED`) | `200 ProviderProfileResponse` |

### Admin Provider Verification Endpoints

| Method | Path | Access | Request / Params | Response |
|---|---|---|---|---|
| `GET` | `/api/admin/providers` | `ADMIN` | `?status=&page=0&size=20` (includes `resubmitted` flag) | `200 PageResponse<AdminProviderSummaryResponse>` |
| `GET` | `/api/admin/providers/{id}` | `ADMIN` | Full onboarding detail including services, documents, availability, and `verificationHistory` | `200 AdminProviderDetailResponse` |
| `GET` | `/api/admin/providers/{id}/documents/{docId}/file` | `ADMIN` | Streams provider document bytes (`Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`) | `200 byte[]` |
| `PATCH` | `/api/admin/providers/{id}/verification` | `ADMIN` | `{ status (APPROVED \| REJECTED \| SUSPENDED), remarks? }`; `APPROVED` checks displayName, city, bio, >= 1 service, and >= 1 `ID_PROOF` document (`422` returns `unmetRequirements` list) | `200 AdminProviderDetailResponse` |

### Public Provider Endpoints

| Method | Path | Access | Request / Params | Response |
|---|---|---|---|---|
| `GET` | `/api/providers` | public | `?serviceId=&city=&minRating=&page=0&size=20` (`APPROVED` only; omits coordinates, `userId`, documents) | `200 PageResponse<PublicProviderSummaryResponse>` |
| `GET` | `/api/providers/{id}` | public | `APPROVED` only (`404` otherwise; safe public fields, services, availability) | `200 PublicProviderDetailResponse` |

## catalog-service (`8083`)

### Public Catalog Endpoints

| Method | Path | Access | Request / Params | Response |
|---|---|---|---|---|
| `GET` | `/api/catalog/categories` | public | Active categories ordered by name | `200 List<CategoryResponse>` |
| `GET` | `/api/catalog/services` | public | `?categoryId=&q=&page=0&size=20` (active services under active categories only) | `200 PageResponse<ServiceResponse>` |
| `GET` | `/api/catalog/services/{id}` | public | Returns `404` if service or parent category is inactive | `200 ServiceResponse` |

### Admin Catalog Endpoints

| Method | Path | Access | Request / Params | Response |
|---|---|---|---|---|
| `GET` | `/api/admin/catalog/categories` | `ADMIN` | All categories (active and inactive) | `200 List<CategoryResponse>` |
| `POST` | `/api/admin/catalog/categories` | `ADMIN` | `{ name (2..100), description?, iconUrl?, active? }` (generates unique slug) | `201 CategoryResponse` |
| `PUT` | `/api/admin/catalog/categories/{id}` | `ADMIN` | `{ name (2..100), description?, iconUrl?, active? }` | `200 CategoryResponse` |
| `DELETE` | `/api/admin/catalog/categories/{id}` | `ADMIN` | Soft-deactivates (`active = false`, no hard delete) | `204 No Content` |
| `GET` | `/api/admin/catalog/services` | `ADMIN` | `?categoryId=&q=&active=&page=0&size=20` | `200 PageResponse<ServiceResponse>` |
| `POST` | `/api/admin/catalog/services` | `ADMIN` | `{ categoryId, name, description?, pricingType, basePrice >= 0, unit?, durationMinutes?, active? }` | `201 ServiceResponse` |
| `PUT` | `/api/admin/catalog/services/{id}` | `ADMIN` | Same as `POST` | `200 ServiceResponse` |
| `DELETE` | `/api/admin/catalog/services/{id}` | `ADMIN` | Soft-deactivates (`active = false`, no hard delete) | `204 No Content` |

### Internal Catalog Endpoints

| Method | Path | Access | Request / Params | Response |
|---|---|---|---|---|
| `GET` | `/internal/services` | `INTERNAL_API_KEY` | `?ids=<uuid1,uuid2>` (max 100 IDs); batch lookup returning `{ id, name, categoryName, active }` for `user-service` | `200 List<InternalServiceSummaryResponse>` |
| `GET` | `/internal/services/{id}` | `INTERNAL_API_KEY` | Service lookup for `booking-service` and `user-service` | `200 ServiceResponse` |

### Common Infrastructure Endpoints (all four backend services)

| Method | Path | Access | Response | Notes |
|---|---|---|---|---|
| `GET` | `/actuator/health` | public | `200 {"status":"UP"}` | Container healthcheck |
| `GET` | `/v3/api-docs` | `dev` profile only | OpenAPI JSON | Denied in `prod` (`403`) |
| `GET` | `/swagger-ui/index.html` | `dev` profile only | Swagger UI | Denied in `prod` (`403`) |
| Any `/internal/**` | `/internal/**` | `INTERNAL_API_KEY` header only | Service-specific | Rejects JWT-only calls with `401` |
| Any unimplemented route | `/**` | denied / `403` | `401` or `403` JSON error | `booking-service` and Module 4+ routes deny until implemented |
