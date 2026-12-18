# admin-web

Admin-facing React web application for HomeServe (authentication, provider verification approvals, user management, service catalog CRUD, bookings, and platform stats).

- Port: `5175`

## Pages (current)

- `/login` - Administrator sign-in (no public registration)
- `/` - Protected Admin Dashboard (`ADMIN` role required) with booking/provider/user summary cards and Recharts analytics charts
- `/catalog/categories` - Create, edit, activate, and deactivate service categories (`ADMIN` role required)
- `/catalog/services` - Search, filter, create, edit, activate, and deactivate services (`ADMIN` role required)
- `/providers` - Filter providers by verification status (with `Resubmitted` indicator), view approval checklist, resolved service names, and verification history timeline, download verification documents, and approve, reject, or suspend providers with remarks (`ADMIN` role required)
- `/bookings` - Filter and search all bookings, inspect snapshots and timelines, assign or reassign eligible approved providers, and cancel bookings (`ADMIN` role required)
- `/users` - List, search, filter by role/status, and block or unblock customer and provider accounts (`ADMIN` role required)
- `/change-password` - Update the logged-in administrator account password (`ADMIN` role required)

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
