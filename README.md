# Rental System

Angular client and Express/MongoDB API for managing rental items, rentals, and purchases after a rental period.

## Requirements

- Node.js 22 or later and npm
- MongoDB running locally, or a MongoDB connection string

## Setup

1. Install the frontend dependencies from the repository root:

   ```bash
   npm install
   ```

2. Configure and install the API:

   ```bash
   cd backend
   cp .env.example .env
   npm install
   ```

   Edit `backend/.env`. Set `MONGODB_URI` and replace `JWT_SECRET` with a random value of at least 32 characters. `MONGODB_DATABASE` defaults to `rental-cars`. To create the initial admin account, set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` (12 to 72 bytes). The API creates that account if it does not exist.

   Public registration intentionally creates client accounts only. Administrators can create additional admin accounts from their dashboard; this prevents public users from granting themselves admin access.

3. Start the API and frontend in separate terminals, from the repository root:

   ```bash
   cd backend
   npm run dev
   ```

   ```bash
   npm start
   ```

4. Open [http://localhost:4200](http://localhost:4200). Sign in using the configured admin account or create a client account from the registration page.

The API listens on `http://localhost:3000`; `CLIENT_URL` in the backend environment controls which frontend origin can connect. Startup waits for MongoDB and logs the connected database name. On first startup with an empty item collection, it adds three sample rental cars; existing inventory is left unchanged. Clients can browse these items from their dashboard. `GET /api/health` reports the current database connection state.

## Features

- Admin item create/edit/delete, client directory, rental request approval/rejection/return, and revenue statistics.
- Client item search and filters, rental requests, rental history, and purchase after the full approved rental period.
- JWT authentication, bcrypt password hashing, role-protected API routes and Angular routes.
- Rental inventory is reserved only when an admin approves a request; approval fails if no quantity remains. Inventory quantity is reduced when a renter buys the reserved item, and returned reservations become available again.

## API overview

| Method | Endpoint | Access |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Public; creates a client |
| `POST` | `/api/auth/admin/register` | Admin |
| `POST` | `/api/auth/login` | Public |
| `GET` | `/api/auth/me` | Authenticated |
| `GET` | `/api/items` | Public; supports `search`, `category`, `minPrice`, `maxPrice`, `available=true` |
| `POST` | `/api/items` | Admin |
| `PUT`, `DELETE` | `/api/items/:id` | Admin |
| `POST` | `/api/rentals` | Client |
| `GET` | `/api/rentals/mine` | Client |
| `GET` | `/api/rentals` | Admin |
| `PUT` | `/api/rentals/:id/approve`, `/reject`, `/return` | Admin |
| `PUT` | `/api/rentals/:id/buy` | Owning client, after the rental period |
| `GET` | `/api/admin/dashboard`, `/clients` | Admin |
| `GET` | `/api/health` | Public |

## Development

From the repository root, `npm run build` builds the Angular frontend and `npm test` runs its unit tests. From `backend/`, `npm start` starts the API without watch mode.
