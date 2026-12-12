# HomeServe Architecture

This document describes the architecture currently implemented in the repository.

## High-Level Topology

```text
React Apps (Vite + TypeScript)
  customer-web (:5173) | provider-web (:5174) | admin-web (:5175)
                                |
                            HTTP / CORS
                                |
  API Gateway (Spring Cloud Gateway WebFlux :8080)
       |              |               |                |
  auth-service   user-service   catalog-service   booking-service
    (:8081)        (:8082)         (:8083)          (:8084)
       |              |               |                |
  schema: auth   schema: users  schema: catalog   schema: booking
       \              |               |               /
               PostgreSQL 17 (host 5433, container 5432)
```

## Components

- `backend/gateway` (port `8080`, reactive WebFlux): Single host-exposed HTTP entry point for API traffic. Validates HS256 JWTs (issuer `homeserve-auth`), strips any client-supplied `X-User-Id` and `X-User-Role` headers before setting trusted values from validated JWT claims, enforces public vs. `ADMIN` vs. authenticated route access, forwards `Authorization`, and returns JSON `401`/`403` errors. Does not route `/internal/**`. Enforces CORS from `ALLOWED_ORIGINS` on both gateway routes and `/actuator/health`.
- `backend/auth-service` (port `8081`, schema `auth`): Owns `auth_users` (trim/lowercased emails with case-insensitive unique index) and `refresh_tokens` (SHA-256 hashed, rotated on refresh, reuse of revoked tokens revokes all active tokens for that user). Issues HS256 JWT access tokens (15m TTL) and opaque refresh tokens (7d TTL), hashes passwords with BCrypt, seeds an initial `ADMIN` from `ADMIN_EMAIL` and `ADMIN_PASSWORD`, and serves admin user search and block/unblock endpoints.
- `backend/user-service` (port `8082`, schema `users`): Owns `user_profiles` and `addresses` (with partial unique index `uq_addresses_one_default_per_user`). Creates user profiles lazily and idempotently on first `GET /api/users/me` or address write via an isolated `REQUIRES_NEW` transaction so concurrent first-request races roll back cleanly and re-read. Enforces JWT validation, ownership filtering (`404` on foreign address IDs), `CUSTOMER` role for `/api/users/me/addresses`, and `INTERNAL_API_KEY` on `/internal/addresses/{id}`. Provider onboarding endpoints are scheduled for Module 4.
- `backend/catalog-service` (port `8083`, schema `catalog`): Validates HS256 JWTs and enforces `INTERNAL_API_KEY` on `/internal/**`. Catalog endpoints are scheduled for Module 3.
- `backend/booking-service` (port `8084`, schema `booking`): Validates HS256 JWTs and enforces `INTERNAL_API_KEY` on `/internal/**`. Booking endpoints are scheduled for later modules.
- `frontend/customer-web` (`5173`), `frontend/provider-web` (`5174`), `frontend/admin-web` (`5175`): React 18 + TypeScript (strict) + Vite + Tailwind CSS apps with Zustand auth persistence, Axios Bearer token attachment and 401 single-flight refresh retry, role-guarded routes, Login/Logout, and role-scoped Registration (`customer-web` and `provider-web` only).

## Key Decisions (Current State)

1. **Database-per-service isolation:** One PostgreSQL 17 instance with separate schemas (`auth`, `users`, `catalog`, `booking`) initialized by `infrastructure/postgres/init.sql`. Each service sets `hibernate.default_schema` to its own schema and `spring.jpa.hibernate.ddl-auto: validate`.
2. **Schema migrations:** Flyway owns schema evolution (`V1__init.sql` in all services; `V2__auth_tables.sql` in `auth-service`; `V2__user_profiles_addresses.sql` in `user-service`).
3. **Authentication & defense-in-depth:** Gateway and all four backend services use Spring Security OAuth2 Resource Server (Nimbus) configured strictly for HS256 and issuer `homeserve-auth`. Downstream services verify JWTs independently and enforce method-level `@PreAuthorize` checks.
4. **Internal service calls:** Endpoints under `/internal/**` are never routed by `gateway` and accept only a constant-time `INTERNAL_API_KEY` header (`MessageDigest.isEqual`), never a user JWT.
5. **Network boundary:** In `infrastructure/docker-compose.yml`, only `gateway` (`8080`) and `postgres` (`5433`) publish host ports. Backend services run inside the Compose network with `JAVA_TOOL_OPTIONS=-Xmx256m`.
6. **Reactive gateway:** `backend/gateway` uses Spring Cloud `2025.0.3` (`spring-cloud-starter-gateway-server-webflux`) without `spring-boot-starter-web`, configured via `spring.cloud.gateway.server.webflux.*`.

## Known Limitations

These intentional limitations are tracked for hardening in Module 9:

1. **Shared symmetric HS256 secret:** `gateway` and all backend services share one `JWT_SECRET` rather than asymmetric key signing (RS256/JWKS).
2. **Access token grace window after blocking:** Blocking a user revokes refresh tokens immediately, but any already-issued access token stays valid until expiry (maximum 15 minutes).
3. **Concurrent refresh across tabs:** Two browser tabs refreshing the same refresh token concurrently trigger reuse detection on the second request, revoking the user's tokens and signing both tabs out.
4. **Token storage in `localStorage`:** Auth tokens are stored in `localStorage` via Zustand `persist` rather than `HttpOnly` cookies.
5. **No login rate limiting:** Auth endpoints do not yet enforce per-IP or per-account brute-force rate limits.
