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
