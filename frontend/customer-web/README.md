# customer-web

Customer-facing React web application for HomeServe (authentication, service discovery, booking, tracking, reviews, and address management).

- Port: `5173`

## Pages (current)

- `/` - Public home with active service categories, search bar, featured services, and gateway health check
- `/services` - Public service list with category filter, keyword search, and pagination
- `/services/:id` - Public service detail page showing service pricing and approved providers offering that service
- `/login` - Customer sign-in
- `/register` - Customer self-registration (`CUSTOMER` role)
- `/profile` - Customer profile view/edit and saved addresses summary (`CUSTOMER` role required)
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
