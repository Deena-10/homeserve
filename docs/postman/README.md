# HomeServe Postman Collection

Collection and environment template covering the REST endpoints for Modules 1 through 9 through the API gateway (`http://localhost:8080`).

## Files

- `homeserve.postman_collection.json` - Postman v2.1 collection grouped by module.
- `homeserve.postman_environment.json` - Environment template containing `baseUrl` and empty placeholders for credentials, tokens, and resource IDs.

## How to import

1. Open Postman and click **Import**.
2. Drag and drop both `homeserve.postman_collection.json` and `homeserve.postman_environment.json` from `docs/postman/`.
3. Select **HomeServe Local** in the active environment dropdown (top right).
4. Edit the environment variables in your local Postman workspace (never commit secrets back to Git) and fill in `customerEmail`, `customerPassword`, `providerEmail`, `providerPassword`, `adminEmail`, and `adminPassword`.

## Recommended run order

1. **1. Auth and Security**: Run **Register Customer**, **Register Provider**, and **Login (Admin)** (or the corresponding Login requests). Scripts automatically store `accessToken`/`refreshToken`, `providerAccessToken`/`providerRefreshToken`, and `adminAccessToken`/`adminRefreshToken`.
2. **2. Customer Profile and Addresses**: Call **Get My Profile** and **Add Address** (saves `addressId` automatically).
3. **3. Service Catalog**: Run **Public - List Categories** and **Public - Search Services** (saves `categoryId` and `serviceId` automatically), or use the **Admin** requests.
4. **4. Provider Onboarding and Verification**:
   - Run **Provider - Create Profile** (saves `providerId`), **Provider - Configure Services**, **Provider - Upload Verification Document** (select a real PDF, JPEG, or PNG under 5 MB in the `file` multipart field; saves `documentId`), and **Provider - Configure Weekly Availability**.
   - Optional rejection and resubmission flow: run **Admin - Reject Provider**, **Provider - Delete Document** / upload replacement `ID_PROOF`, then **Provider - Request Review Again (Resubmit)**.
   - Run **Admin - List Pending Providers**, **Admin - Get Provider Detail**, **Admin - Download Provider Document**, and **Admin - Approve Provider**.
   - Run **Provider - Toggle Online**, then **Public - Search Approved Providers** and **Public - Get Approved Provider Detail**.
5. **5. Booking Creation, Fulfilment, Invoices and Reviews**:
   - Run **Customer - Create Booking** (generates future `scheduledStart`, saves `bookingId` and `completionOtp`), optionally **Customer - Upload Booking Photo**, **Customer - My Bookings**, and **Get Booking Detail**.
   - Run **Provider - List Open Requests**, **Provider - Accept Booking**, **Provider - Mark On The Way**, **Provider - Start Work**, and **Provider - Complete Job With OTP** (submits `{{completionOtp}}` and creates the invoice).
   - Run **Get Booking Invoice**, **Customer - Submit Review**, **Provider - My Reviews**, and **Provider - Recent Customers**.
6. **6. Admin Operations, Earnings and Hardening (Modules 8-9)**:
   - Run **Customer - Delete Booking Photo**, **Provider - Earnings Summary**, **Admin - List All Bookings**, **Admin - Get Booking Detail**, **Admin - Assign Provider to Booking**, **Admin - Cancel Booking**, **Admin - Booking Stats**, **Admin - Provider Stats**, and **Admin - Auth Stats**.
