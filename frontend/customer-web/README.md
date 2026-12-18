# customer-web

Customer-facing React web application for HomeServe (authentication, service discovery, booking, tracking, reviews, and address management).

- Port: `5173`

## Pages (current)

- `/` - Public home with active service categories, search bar, featured services, recent completed services (signed-in customer), and gateway health check
- `/services` - Public service list with category filter, keyword search, and pagination
- `/services/:id` - Public service detail page with pricing, approved providers (including ratings), and customer booking creation form
- `/bookings` - Customer bookings list with Upcoming, In progress, Completed, and Cancelled tabs (`CUSTOMER` role required)
- `/bookings/:id` - Booking detail with completion OTP, status timeline, photo upload/download/delete, cancel form, invoice link, and review rating form (`CUSTOMER` role required)
- `/bookings/:id/invoice` - Printable invoice view with Print / Save as PDF (`CUSTOMER` role required)
- `/login` - Customer sign-in
- `/register` - Customer self-registration (`CUSTOMER` role)
- `/profile` - Customer profile view/edit, change password form, saved addresses summary, and recent services (`CUSTOMER` role required)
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
