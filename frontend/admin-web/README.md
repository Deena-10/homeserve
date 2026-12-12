# admin-web

Admin-facing React web application for HomeServe (authentication, provider verification approvals, user management, service catalog CRUD, bookings, and platform stats).

- Port: `5175`

## Pages (current)

- `/login` - Administrator sign-in (no public registration)
- `/` - Protected Admin Portal (`ADMIN` role required) with sign-out and gateway health check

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
