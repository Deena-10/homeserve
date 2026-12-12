# HomeServe Architecture

This document describes the current Phase 0 (Foundation) architecture implemented in the repository.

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

- `backend/gateway` (port `8080`, reactive WebFlux): Single host-exposed HTTP entry point for API traffic. Routes `/api/auth/**`, `/api/admin/auth/**`, `/api/users/**`, `/api/providers/**`, `/api/provider/**`, `/api/admin/providers/**`, `/api/catalog/**`, `/api/admin/catalog/**`, `/api/bookings/**`, `/api/admin/bookings/**`, and `/api/admin/stats/**` to the four backend services. Does not route `/internal/**`. Enforces CORS from `ALLOWED_ORIGINS` on both gateway routes and `/actuator/health`.
- `backend/auth-service` (port `8081`, schema `auth`): Authentication and account status service skeleton.
- `backend/user-service` (port `8082`, schema `users`): User profile, address, and provider profile service skeleton.
- `backend/catalog-service` (port `8083`, schema `catalog`): Category and service catalog service skeleton.
- `backend/booking-service` (port `8084`, schema `booking`): Booking lifecycle and review service skeleton.
- `frontend/customer-web` (`5173`), `frontend/provider-web` (`5174`), `frontend/admin-web` (`5175`): React 18 + TypeScript (strict) + Vite + Tailwind CSS skeletons with Axios (`VITE_API_URL`) and TanStack Query checking gateway `/actuator/health`.

## Key Decisions (Current State)

1. **Database-per-service isolation:** One PostgreSQL 17 instance with separate schemas (`auth`, `users`, `catalog`, `booking`) initialized by `infrastructure/postgres/init.sql`. Each service sets `hibernate.default_schema` to its own schema and `spring.jpa.hibernate.ddl-auto: validate`.
2. **Schema migrations:** Flyway owns schema evolution (`V1__init.sql` baseline currently in place per service).
3. **Security baseline (Phase 0):** Each backend service enables Spring Security and permits only `/actuator/health/**` (plus Swagger/OpenAPI endpoints when `dev` profile is active), denying all other requests until JWT authentication is added in Module 1.
4. **Network boundary:** In `infrastructure/docker-compose.yml`, only `gateway` (`8080`) and `postgres` (`5433`) publish host ports. Backend services run inside the Compose network with `JAVA_TOOL_OPTIONS=-Xmx256m`.
5. **Reactive gateway:** `backend/gateway` uses Spring Cloud `2025.0.3` (`spring-cloud-starter-gateway-server-webflux`) without `spring-boot-starter-web`, configured via `spring.cloud.gateway.server.webflux.*`.
