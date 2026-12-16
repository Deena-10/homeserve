# admin-web

Admin-facing React web application for HomeServe (authentication, provider verification approvals, user management, service catalog CRUD, bookings, and platform stats).

- Port: `5175`

## Pages (current)

- `/login` - Administrator sign-in (no public registration)
- `/` - Protected Admin Portal (`ADMIN` role required) with sign-out, quick links, and gateway health check
- `/catalog/categories` - Create, edit, activate, and deactivate service categories (`ADMIN` role required)
- `/catalog/services` - Search, filter, create, edit, activate, and deactivate services (`ADMIN` role required)
- `/providers` - Filter providers by verification status (with `Resubmitted` indicator), view approval checklist, resolved service names, and verification history timeline, download verification documents, and approve, reject, or suspend providers with remarks (`ADMIN` role required)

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
