# Infrastructure

Local Docker Compose stack and PostgreSQL initialization for HomeServe.

## Files

- `docker-compose.yml` - Starts PostgreSQL 17 (`5433:5432`), RustFS (`rustfs/rustfs:1.0.7`, internal S3 storage only), `auth-service`, `user-service`, `catalog-service`, `booking-service`, and `gateway` (`8080:8080`).
- `postgres/init.sql` - Creates the `auth`, `users`, `catalog`, and `booking` schemas on initial database startup.

## Usage (from repository root)

1. Create your local `.env` file if you do not have one yet:

   ```powershell
   Copy-Item .env.example .env
   ```

2. Build and start the stack (pass `--env-file .env` because the compose file is inside `infrastructure/`):

   ```powershell
   docker compose --env-file .env -f infrastructure/docker-compose.yml up --build
   ```

3. Stop the stack (keeps the `postgres_data` and `rustfs_data` volumes):

   ```powershell
   docker compose --env-file .env -f infrastructure/docker-compose.yml down
   ```

## Port Notes

- PostgreSQL is exposed on host port `5433` (`POSTGRES_HOST_PORT=5433`) so it does not clash with a local Postgres installation on `5432`.
- Only `gateway` (`8080`) and `postgres` (`5433`) publish ports to the host. `rustfs` has no published host ports; all API and document download traffic goes through `gateway`.
