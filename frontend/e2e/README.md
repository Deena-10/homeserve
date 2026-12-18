# HomeServe E2E Tests

End-to-end Playwright suite covering core customer, provider, admin, and session-expiry browser flows against the local compose stack and frontend dev servers.

## Prerequisites

1. Start the backend compose stack and wait until healthy:
   ```powershell
   docker compose --env-file .env -f infrastructure/docker-compose.yml up -d --wait
   ```
2. Seed the demo accounts:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\seed-demo-data.ps1
   ```
3. Install dependencies and Chromium (once):
   ```powershell
   cd frontend/e2e
   npm install
   npx playwright install chromium
   ```

## Run

`playwright.config.ts` starts or reuses the three Vite dev servers (`5173`, `5174`, `5175`):

```powershell
cd frontend/e2e
npm run e2e
```
