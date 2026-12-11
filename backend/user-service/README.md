# user-service

User and provider profile service for HomeServe. Owns customer profiles and addresses, provider profiles, offered services, verification documents, availability, and ratings.

- Port: `8082` (override with `PORT`)
- Schema: `users`

## Endpoints (current)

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
| `POSTGRES_PASSWORD` | `change_me` | PostgreSQL password |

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
