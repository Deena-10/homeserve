# user-service

User and provider profile service for HomeServe. Owns customer profiles and addresses, and in later modules provider profiles, offered services, verification documents, availability, and ratings.

- Port: `8082` (override with `PORT`)
- Schema: `users`

## Endpoints (current)

- `GET /api/users/me` - Lazily create or fetch own user profile (authenticated)
- `PUT /api/users/me` - Update own name, phone, and photo URL (authenticated)
- `GET /api/users/me/addresses` - List caller's saved addresses (`CUSTOMER`)
- `POST /api/users/me/addresses` - Create address; first becomes default (`CUSTOMER`)
- `PUT /api/users/me/addresses/{id}` - Update owned address or switch default (`CUSTOMER`)
- `DELETE /api/users/me/addresses/{id}` - Delete owned address; promotes another if default (`CUSTOMER`)
- `GET /internal/addresses/{id}?userId=<uuid>` - Internal address lookup for `booking-service` (`X-Internal-Api-Key`)
- `GET /actuator/health` - Service health status (`UP`)
- `GET /swagger-ui/index.html` - OpenAPI UI (enabled in `dev` profile only)

## Environment Variables

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `8082` | HTTP server port |
| `SPRING_PROFILES_ACTIVE` | `dev` | Active Spring profile (`dev` or `prod`) |
| `POSTGRES_HOST` | `localhost` | PostgreSQL host |
| `POSTGRES_PORT` | `5433` | PostgreSQL port |
| `POSTGRES_DB` | `homeserve` | PostgreSQL database name |
| `POSTGRES_USER` | `homeserve` | PostgreSQL username |
| `POSTGRES_PASSWORD` | `change_me` (dev), required in `prod` | PostgreSQL password |
| `JWT_SECRET` | dev default, required in `prod` | HS256 signing secret (min 32 bytes) |
| `INTERNAL_API_KEY` | dev default, required in `prod` | Shared key for `/internal/**` |

## How to Run

Start PostgreSQL on `localhost:5433` (database `homeserve`), then run:

```powershell
.\mvnw.cmd spring-boot:run
```

Or build and run with Docker:

```powershell
docker build -t homeserve/user-service .
docker run -p 8082:8082 -e POSTGRES_HOST=host.docker.internal homeserve/user-service
```

## How to Test

Requires Docker running for Testcontainers PostgreSQL:

```powershell
.\mvnw.cmd test
```
