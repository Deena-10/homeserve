# provider-web

Provider-facing React web application for HomeServe (authentication, onboarding, offered services, job fulfilment, availability, earnings, and reviews).

- Port: `5174`

## Pages (current)

- `/login` - Provider sign-in
- `/register` - Provider self-registration (`PROVIDER` role)
- `/` - Protected Provider Portal (`PROVIDER` role required) with verification status summary, onboarding link, online toggle, sign-out, and gateway health check
- `/onboarding` - Provider onboarding workflow: profile details, offered catalog services with custom pricing, PDF/JPEG/PNG document uploads and downloads, weekly availability slots, and online availability toggle (`PROVIDER` role required)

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
