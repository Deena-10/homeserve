# HomeServe Demo Scripts

Helper scripts for local development and testing against the API gateway.

## seed-demo-data.ps1

Windows PowerShell 5.1 script that idempotently creates demo customer and approved online provider accounts through the API gateway.

### Prerequisites

1. Start the backend compose stack and wait for all services to be healthy:
   ```powershell
   docker compose --env-file .env -f infrastructure/docker-compose.yml up -d --wait
   ```
2. Ensure `.env` in the repository root defines `ADMIN_EMAIL` and `ADMIN_PASSWORD`. The script reads these values silently without printing them.

### Usage

Run with the default local gateway (`http://localhost:8080`):

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\seed-demo-data.ps1
```

Also seed a Coimbatore address and sample bookings (one completed and reviewed with an invoice, plus one open `REQUESTED` booking):

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\seed-demo-data.ps1 -WithBookings
```

Specify a custom gateway URL:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\seed-demo-data.ps1 -BaseUrl http://localhost:8080
```

Non-localhost targets are rejected by default to avoid accidentally seeding a shared environment. Pass `-Force` only when intentionally targeting a non-localhost gateway:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\seed-demo-data.ps1 -BaseUrl https://staging.example.com -Force
```

### Seeded Data

- Customers (`customer1@example.com`, `customer2@example.com`, phones `9000000001` and `9000000002`)
- Providers (`provider1@example.com`, `provider2@example.com`, phones `9000000003` and `9000000004`), located in `Coimbatore`, configured with 2 to 3 catalog services, Mon-Sat availability (`09:00:00` to `18:00:00`), a valid PNG `ID_PROOF` document, admin verification set to `APPROVED`, and `online = true`.
- Re-running the script skips accounts that already exist and leaves approved providers untouched except ensuring `online = true`.

## check-prod-config.ps1

Starts each of the five backend service JARs with `SPRING_PROFILES_ACTIVE=prod` and cleared secret/required environment variables, confirms each fails fast with a clear missing-variable error, and prints all production variables required per service.

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\check-prod-config.ps1
```

Pass `-SkipBuild` if executable JARs under `backend/*/target/` are already built.

## smoke-test.ps1

Windows PowerShell 5.1 script that runs an end-to-end verification of modules 1 to 8 through the API gateway (`http://localhost:8080`). It checks health, forged `X-User-Role` rejection, register/login/refresh/reuse/logout/change-password, 404/405/415 standard error JSON, catalog, customer profile/address, provider onboarding and S3 document upload/download, admin approval, booking creation/photo upload/delete/accept/OTP completion, invoice, review and rating update, admin booking assign/cancel/stats, provider earnings, user block/unblock, and auth 429 rate limiting.

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\smoke-test.ps1
```

Pass `-BaseUrl https://... -Force` only when intentionally targeting a non-localhost gateway. Reads `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env` silently without printing them, prints PASS/FAIL per check, and exits non-zero on any failure.
