# catalog-service

Service catalog microservice for HomeServe. Owns service categories and service definitions (`FIXED`, `HOURLY`, `PER_SQFT`, `QUOTE`).

- Port: `8083` (override with `PORT`)
- Schema: `catalog`

## Endpoints (current)

- `GET /api/catalog/categories` - List active categories (public)
- `GET /api/catalog/services?categoryId=&q=&page=0&size=20` - Search active services under active categories (public)
- `GET /api/catalog/services/{id}` - Service detail if active (public)
- `GET/POST/PUT/DELETE /api/admin/catalog/categories` - Manage categories and soft-deactivate via `active=false` (`ADMIN`)
- `GET/POST/PUT/DELETE /api/admin/catalog/services` - Manage services and soft-deactivate via `active=false` (`ADMIN`)
- `GET /internal/services?ids=<uuid1,uuid2>` - Batch internal service summary lookup (max 100 IDs, `X-Internal-Api-Key`)
- `GET /internal/services/{id}` - Internal service lookup (`X-Internal-Api-Key`)
- `GET /actuator/health` - Service health status (`UP`)
- `GET /swagger-ui/index.html` - OpenAPI UI (enabled in `dev` profile only)

## Environment Variables

| Variable | Default (dev) | Purpose |
|---|---|---|
| `PORT` | `8083` | HTTP server port |
| `SPRING_PROFILES_ACTIVE` | `dev` | Active Spring profile (`dev` or `prod`) |
| `POSTGRES_HOST` | `localhost` | PostgreSQL host |
| `POSTGRES_PORT` | `5433` | PostgreSQL port |
| `POSTGRES_DB` | `homeserve` | PostgreSQL database name |
| `POSTGRES_USER` | `homeserve` | PostgreSQL username |
| `POSTGRES_PASSWORD` | `change_me` (no default in `prod`) | PostgreSQL password |
| `JWT_SECRET` | dev default, required in `prod` | HS256 signing secret (min 32 bytes) |
| `INTERNAL_API_KEY` | dev default, required in `prod` | Shared key for `/internal/**` |

## How to Run

Start PostgreSQL on `localhost:5433` (database `homeserve`), then run:

```powershell
.\mvnw.cmd spring-boot:run
```

Or build and run with Docker:

```powershell
docker build -t homeserve/catalog-service .
docker run -p 8083:8083 -e POSTGRES_HOST=host.docker.internal homeserve/catalog-service
```

## How to Test

Requires Docker running for Testcontainers PostgreSQL:

```powershell
.\mvnw.cmd test
```
