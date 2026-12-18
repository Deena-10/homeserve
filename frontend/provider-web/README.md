# provider-web

Provider-facing React web application for HomeServe (authentication, onboarding, offered services, job fulfilment, availability, earnings, and reviews).

- Port: `5174`

## Pages (current)

- `/login` - Provider sign-in
- `/register` - Provider self-registration (`PROVIDER` role)
- `/` - Provider Dashboard (`PROVIDER` role required) showing new matching open requests (accept/reject), upcoming jobs, account summary, and gateway health check
- `/jobs/:id` - Job detail (`PROVIDER` role required) showing customer details, full address, problem photos, status transitions (`PROVIDER_ON_THE_WAY`, `IN_PROGRESS`, `COMPLETED` with OTP), cancel form, timeline, and invoice link
- `/jobs/:id/invoice` - Printable invoice view with Print / Save as PDF (`PROVIDER` role required)
- `/history` - Completed and cancelled jobs list with status filter (`PROVIDER` role required)
- `/customers` - Distinct recent customers served on completed jobs with city and last service date (`PROVIDER` role required)
- `/reviews` - My Reviews page displaying customer ratings and average rating (`PROVIDER` role required)
- `/earnings` - Provider Earnings page with date range filter, day/week/month grouping chart, billed total, and completed job invoice links (`PROVIDER` role required)
- `/profile` - Provider My Profile view (account details from `/api/users/me`, provider summary, service names, ratings, verification/online status, change password form, and links to edit onboarding) (`PROVIDER` role required)
- `/onboarding` - Provider onboarding workflow: live approval checklist, rejection remarks with resubmit action, profile details, offered catalog services with custom pricing, PDF/JPEG/PNG document uploads, downloads, and delete (`PENDING`/`REJECTED` only), weekly availability slots, and online availability toggle (`PROVIDER` role required)

## Environment Variables

Copy `.env.example` to `.env`:

```dotenv
VITE_API_URL=http://localhost:8080
```

## Scripts

```powershell
npm install
npm run dev
npm run build
npm run lint
npm run format:check
npm test
```
