# HomeServe API Specification

This document tracks the endpoints currently implemented in the repository.

Standard JSON error body (returned for `400`, `401`, `403`, `404`, `405`, `409`, `415`, `422`, `429`, `500` by all services and the gateway, with no stack traces or internal URLs):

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
- On every request, `gateway` removes any client-supplied `X-User-Id`, `X-User-Role`, `X-Forwarded-For`, and `Forwarded` headers, sets `X-User-Id` and `X-User-Role` from validated JWT claims, and sets `X-Forwarded-For` from the real socket remote address before forwarding (while keeping `Authorization`)
- `/internal/**` is never routed (`404`)

### Configured Route Forwarding

- `auth-service`: `/api/auth/**`, `/api/admin/auth/**`
- `user-service`: `/api/users/**`, `/api/providers/**`, `/api/provider/profile/**`, `/api/provider/services/**`, `/api/provider/documents/**`, `/api/provider/availability/**`, `/api/provider/verification/**`, `/api/provider/online/**`, `/api/admin/providers/**`
- `catalog-service`: `/api/catalog/**`, `/api/admin/catalog/**`
- `booking-service`: `/api/bookings/**`, `/api/provider/bookings/**`, `/api/provider/reviews/**`, `/api/provider/earnings/**`, `/api/admin/bookings/**`, `/api/admin/stats/**`

## auth-service (`8081`)

### Public & Authenticated Auth Endpoints

| Method | Path | Access | Request / Params | Response |
|---|---|---|---|---|
| `POST` | `/api/auth/register` | public | `{ name, email, phone, password (8..72), role (CUSTOMER \| PROVIDER) }` (rate-limited: `429` + `Retry-After`) | `201 AuthResponse` |
| `POST` | `/api/auth/login` | public | `{ email, password }` (rate-limited by IP and email: `429` + `Retry-After`) | `200 AuthResponse` |
| `POST` | `/api/auth/refresh` | public | `{ refreshToken }` (rotated; reuse revokes all user tokens; rate-limited: `429` + `Retry-After`) | `200 AuthResponse` |
| `POST` | `/api/auth/logout` | authenticated | `{ refreshToken }` | `204 No Content` |
| `POST` | `/api/auth/change-password` | authenticated | `{ currentPassword, newPassword (8..72) }` | `204 No Content` |

### Admin Auth Endpoints

| Method | Path | Access | Request / Params | Response |
|---|---|---|---|---|
| `GET` | `/api/admin/auth/users` | `ADMIN` | `?role=&status=&q=&page=0&size=20` (max size `100`) | `200 PageResponse<UserSummaryResponse>` |
| `PATCH` | `/api/admin/auth/users/{id}/status` | `ADMIN` | `{ status: ACTIVE \| BLOCKED, reason? }`; cannot block self or any `ADMIN` (`409`) | `200 UserSummaryResponse` |
| `GET` | `/api/admin/auth/stats` | `ADMIN` | Counts of registered accounts by role and status | `200 AdminAuthStatsResponse` |
| `GET` | `/internal/users/{id}` | `INTERNAL_API_KEY` | Lookup registered user identity and phone for `booking-service` | `200 InternalUserResponse` |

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
| `GET` | `/internal/users/{id}` | `INTERNAL_API_KEY` | Lookup user profile name/phone by user ID for `booking-service` | `200 UserProfileResponse` |
| `GET` | `/internal/providers/{id}` | `INTERNAL_API_KEY` | Provider lookup by profile ID or `userId` | `200 InternalProviderResponse` |
| `PATCH` | `/internal/providers/{id}/rating` | `INTERNAL_API_KEY` | `{ rating (1..5) }`; atomically recalculates `ratingAvg` and increments `ratingCount` | `200 ProviderRatingSummaryResponse` |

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
| `GET` | `/api/admin/providers` | `ADMIN` | `?status=&serviceId=&city=&page=0&size=20` (includes `resubmitted` flag) | `200 PageResponse<AdminProviderSummaryResponse>` |
| `GET` | `/api/admin/providers/stats` | `ADMIN` | Counts by verification status (`PENDING`, `APPROVED`, `REJECTED`, `SUSPENDED`) and `onlineCount` | `200 AdminProviderStatsResponse` |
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

## booking-service (`8084`)

### Customer & Participant Booking Endpoints

| Method | Path | Access | Request / Params | Response |
|---|---|---|---|---|
| `POST` | `/api/bookings` | `CUSTOMER` | `{ serviceId, scheduledStart (future, <=60d), addressId, description }`; snapshots service, prices, customer, and address (`JSONB`), hashes 6-digit OTP | `201 BookingDetailResponse` (includes `completionOtp` for customer) |
| `GET` | `/api/bookings/my` | `CUSTOMER` / `PROVIDER` | `?status=&page=0&size=20` (supports multiple `status` params) | `200 PageResponse<BookingSummaryResponse>` |
| `GET` | `/api/bookings/{id}` | `CUSTOMER` / assigned `PROVIDER` / `ADMIN` | Returns full detail, address snapshot, images, and timeline (`completionOtp` shown to customer owner before completion only) | `200 BookingDetailResponse` |
| `POST` | `/api/bookings/{id}/cancel` | `CUSTOMER` / assigned `PROVIDER` | `{ reason (3..500) }`; allowed before `IN_PROGRESS` | `200 BookingDetailResponse` |
| `POST` | `/api/bookings/{id}/images` | `CUSTOMER` (owner) | `multipart/form-data`: `file` (PDF/JPEG/PNG by magic bytes, max 5 MB, max 5 photos per booking) | `201 BookingImageDto` |
| `GET` | `/api/bookings/{id}/images/{imageId}/file` | participant / `ADMIN` | Streams photo bytes (`Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`) | `200 byte[]` |
| `DELETE` | `/api/bookings/{id}/images/{imageId}` | `CUSTOMER` (owner) | Deletes photo (`REQUESTED` or `ACCEPTED` only) and removes object from storage | `204 No Content` |
| `GET` | `/api/bookings/{id}/invoice` | `CUSTOMER` owner / assigned `PROVIDER` | Immutable snapshot invoice (`HS-<year>-<6 digits>`, `paymentNote: Pay on service`) created on `COMPLETED` | `200 InvoiceResponse` |
| `POST` | `/api/bookings/{id}/review` | `CUSTOMER` (owner) | `{ rating (1..5), comment? }`; allowed once on `COMPLETED` booking, calls `user-service` rating update | `201 ReviewDto` |
| `GET` | `/api/bookings/{id}/review` | `CUSTOMER` / assigned `PROVIDER` | Read review for booking | `200 ReviewDto` |

### Provider Fulfilment & Reviews Endpoints

| Method | Path | Access | Request / Params | Response |
|---|---|---|---|---|
| `GET` | `/api/provider/bookings/requests` | `PROVIDER` (`APPROVED` + `online`) | `?page=0&size=20`; redacted customer first name + area only, matching offered services and city | `200 PageResponse<ProviderBookingRequestDto>` |
| `POST` | `/api/provider/bookings/{id}/accept` | `PROVIDER` (`APPROVED` + `online`) | Atomic conditional accept + overlap check (`409` on race loss or time overlap) | `200 BookingDetailResponse` |
| `POST` | `/api/provider/bookings/{id}/reject` | `PROVIDER` (`APPROVED` + `online`) | Records rejection (`booking_provider_rejections`), keeps booking `REQUESTED` for others | `204 No Content` |
| `POST` | `/api/provider/bookings/{id}/status` | assigned `PROVIDER` | `{ status (PROVIDER_ON_THE_WAY \| IN_PROGRESS \| COMPLETED), otp?, note?, finalPrice? }`; `COMPLETED` requires valid OTP (max 5 attempts) and generates invoice | `200 BookingDetailResponse` |
| `GET` | `/api/provider/bookings/recent-customers` | `PROVIDER` | `?page=0&size=20`; distinct customers from `COMPLETED` jobs (`name`, `city`, `lastServiceDate`, `completedJobsCount`) | `200 PageResponse<RecentCustomerDto>` |
| `GET` | `/api/provider/reviews` | `PROVIDER` | `?page=0&size=20`; caller's customer reviews | `200 PageResponse<ReviewDto>` |
| `GET` | `/api/provider/earnings` | `PROVIDER` | `?from=&to=&groupBy=day\|week\|month`; billed total, job count, average, grouped series, completed jobs | `200 ProviderEarningsResponse` |

### Admin Bookings & Stats Endpoints

| Method | Path | Access | Request / Params | Response |
|---|---|---|---|---|
| `GET` | `/api/admin/bookings` | `ADMIN` | `?status=&from=&to=&city=&serviceId=&providerId=&customerId=&q=&page=0&size=20` (max size `100`) | `200 PageResponse<BookingSummaryResponse>` |
| `GET` | `/api/admin/bookings/{id}` | `ADMIN` | Full booking detail with snapshots, timeline, invoice, and review | `200 AdminBookingDetailResponse` |
| `PATCH` | `/api/admin/bookings/{id}/assign` | `ADMIN` | `{ providerId, reason? }`; validates `APPROVED`, service match, city match, no time overlap; `REQUESTED`/`ACCEPTED` only | `200 AdminBookingDetailResponse` |
| `POST` | `/api/admin/bookings/{id}/cancel` | `ADMIN` | `{ reason (3..500) }`; cancels active booking with history event | `200 AdminBookingDetailResponse` |
| `GET` | `/api/admin/stats/bookings` | `ADMIN` | `?from=&to=`; counts by status, total revenue, cancellation rate, top 5 services, bookings per day | `200 AdminBookingStatsResponse` |

### Common Infrastructure Endpoints (all four backend services)

| Method | Path | Access | Response | Notes |
|---|---|---|---|---|
| `GET` | `/actuator/health` | public | `200 {"status":"UP"}` | Container healthcheck |
| `GET` | `/v3/api-docs` | `dev` profile only | OpenAPI JSON | Denied in `prod` (`403`) |
| `GET` | `/swagger-ui/index.html` | `dev` profile only | Swagger UI | Denied in `prod` (`403`) |
| Any `/internal/**` | `/internal/**` | `INTERNAL_API_KEY` header only | Service-specific | Rejects JWT-only calls with `401` |
| Any unimplemented route | `/**` | denied / `403` | `401` or `403` JSON error | Routes outside implemented controller paths are denied |
