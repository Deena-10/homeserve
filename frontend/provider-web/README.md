# provider-web

Provider-facing React web application for HomeServe (authentication, onboarding, offered services, job fulfilment, availability, earnings, and reviews).

- Port: `5174`

## Pages (current)

- `/login` - Provider sign-in
- `/register` - Provider self-registration (`PROVIDER` role)
- `/` - Protected Provider Portal (`PROVIDER` role required) with sign-out and gateway health check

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
