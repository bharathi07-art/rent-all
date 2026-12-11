# Rental Cars

A web-based rental management system for browsing vehicles, submitting rental requests, managing inventory, and completing purchases after a rental period. The application uses Angular for the client and ASP.NET Core with MongoDB for the API and data store.

## Features

- **Client portal:** Browse available vehicles, search and filter the catalog, request rentals, review rental history, and purchase an item after the rental period.
- **Administration:** Manage inventory and client accounts, approve or reject rental requests, record returns, and view dashboard statistics.
- **Inventory management:** Reserve stock when a rental is approved, prevent approvals when stock is unavailable, and restore availability when an item is returned.
- **Authentication and access control:** Client and administrator accounts, JWT-based authentication, password hashing, and role-protected application routes and API endpoints.
- **Starter catalog:** On startup, the API adds any missing sample vehicles without changing existing inventory.

## Requirements

- .NET 10 SDK
- Node.js 22 or later and npm
- MongoDB running locally or a MongoDB connection string

## Getting started

### 1. Install dependencies

From the repository root, install the Angular dependencies:

```bash
npm install
```

Create the API environment file if one does not already exist:

```bash
cp -n backend/.env.example backend/.env
```

The .NET API restores its NuGet packages when it is built or run.

#### Kali/Linux local .NET SDK

If you installed the .NET SDK into `~/.dotnet` and `dotnet` reports that `/usr/share/dotnet/host/fxr` is missing, make sure your shell uses the local SDK before the system installation. Run this in each new terminal:

```bash
export DOTNET_ROOT="$HOME/.dotnet"
export PATH="$DOTNET_ROOT:$PATH"
hash -r
dotnet --info
```

For zsh, add these exports to `~/.zshrc` to keep them in new terminals:

```bash
printf '\nexport DOTNET_ROOT="$HOME/.dotnet"\nexport PATH="$DOTNET_ROOT:$PATH"\n' >> ~/.zshrc
source ~/.zshrc
```

### 2. Configure the API

Edit `backend/.env` and set:

| Variable | Description |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string. |
| `MONGODB_DATABASE` | Database name; defaults to `rental-cars`. |
| `JWT_SECRET` | Secret used to sign tokens; use a random value of at least 32 characters. |
| `CLIENT_URL` | Allowed client origin; defaults to `http://localhost:4200`. |
| `PORT` | API port; defaults to `3000`. |

To create the initial administrator on API startup, set all three variables: `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`. The password must be 12–72 bytes. The API creates the account only if it does not already exist. Public registration creates client accounts; signed-in administrators can create additional administrator accounts from the dashboard.

### 3. Run the application

Start the API in one terminal from the repository root:

```bash
cd backend
dotnet run
```

Start the Angular client from the repository root in another terminal:

```bash
npm start
```

Open [http://localhost:4200](http://localhost:4200). Sign in with the configured administrator account or register a client account. The API is available at [http://localhost:3000](http://localhost:3000).

The API reads `backend/.env` when started from the `backend/` directory, waits for MongoDB during startup, and logs the connected database name. It ensures Toyota Corolla, Honda Civic, and Ford Focus sample listings are present, adding only names that are not already in the catalog. Client catalog requests include only items with available stock.

If `dotnet run` fails with permission denied errors under `backend/bin` or `backend/obj`, and those generated directories are owned by root, fix their ownership from the repository root (do not run `dotnet` with `sudo`):

```bash
sudo chown -R "$USER":"$(id -gn)" backend/bin backend/obj
```

## Rental workflow

1. A client submits a rental request for an available item and selects the rental duration.
2. An administrator approves or rejects the request. Stock is reserved when the request is approved.
3. After the approved rental period, the client can purchase the rented item. A completed purchase reduces inventory.
4. If the item is returned instead, its reserved stock becomes available again.

## API reference

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Check API and database connection status. |
| `POST` | `/api/auth/register` | Public | Register a client account. |
| `POST` | `/api/auth/login` | Public | Sign in. |
| `GET` | `/api/auth/me` | Authenticated | Get the current account. |
| `POST` | `/api/auth/admin/register` | Administrator | Create an administrator account. |
| `GET` | `/api/items` | Public | Browse inventory; supports `search`, `category`, `minPrice`, `maxPrice`, and `available=true` filters. |
| `POST` | `/api/items` | Administrator | Add an item. |
| `PUT`, `DELETE` | `/api/items/:id` | Administrator | Update or delete an item. |
| `POST` | `/api/rentals` | Client | Submit a rental request. |
| `GET` | `/api/rentals/mine` | Client | View the signed-in client’s rentals. |
| `GET` | `/api/rentals` | Administrator | View all rental requests. |
| `PUT` | `/api/rentals/:id/approve` | Administrator | Approve a rental request. |
| `PUT` | `/api/rentals/:id/reject` | Administrator | Reject a rental request. |
| `PUT` | `/api/rentals/:id/return` | Administrator | Record an item return. |
| `PUT` | `/api/rentals/:id/buy` | Owning client | Purchase an item after the rental period. |
| `GET` | `/api/admin/dashboard` | Administrator | View dashboard statistics. |
| `GET` | `/api/admin/clients` | Administrator | List client accounts. |

## Development and tests

Run these commands from the repository root:

```bash
npm run build
npm test
dotnet build backend/RentalCars.Api.csproj
```

`npm run build` builds the Angular client, `npm test` runs the client tests, and `dotnet build backend/RentalCars.Api.csproj` builds the API.
