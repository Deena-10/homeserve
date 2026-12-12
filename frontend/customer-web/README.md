# customer-web

Customer-facing React web application for HomeServe (authentication, service discovery, booking, tracking, reviews, and address management).

- Port: `5173`

## Pages (current)

- `/login` - Customer sign-in
- `/register` - Customer self-registration (`CUSTOMER` role)
- `/` - Protected Customer Portal (`CUSTOMER` role required) with sign-out, quick links, and gateway health check
- `/profile` - Customer profile view and edit (`CUSTOMER` role required)
- `/addresses` - Customer saved addresses list, add, edit, set default, and delete (`CUSTOMER` role required)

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
