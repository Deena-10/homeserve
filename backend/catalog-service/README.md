# catalog-service

Service catalog microservice for HomeServe. Owns service categories and service definitions (`FIXED`, `HOURLY`, `PER_SQFT`, `QUOTE`).

- Port: `8083` (override with `PORT`)
- Schema: `catalog`

## Endpoints (current)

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
