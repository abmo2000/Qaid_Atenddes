```bash
cp .env.local.example .env.local
```

Edit `.env.local` and set:
- `NEXT_PUBLIC_APPWRITE_PROJECT_ID`
- `APPWRITE_API_KEY`
- initial super admin credentials: `SEED_SUPERADMIN_EMAIL`, `SEED_SUPERADMIN_PASSWORD`

### 4) Run the seed script

This script creates the database, collections, indexes, and the initial super admin user.

```bash
npm run seed
```

After the script completes, use the generated super admin credentials to log in at `/login`.

### 5) Run the app locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## Add offices and employees

1. Log in as Super Admin, go to the **Offices** tab, and add a new office:
   - **Coordinates**: use the current location button if you are at the office, or enter latitude/longitude manually.
   - **Allowed radius (meters)**: the office radius (recommended 100-200 meters).
   - **Office public IP**: get it from a device connected to the office network via a site like `whatismyipaddress.com`.

2. To add a new employee account (Auth + profile), run:

```bash
npm run add-employee -- "John Doe" "john@company.com" "Password123!" employee OFFICE_ID
```

Replace `OFFICE_ID` with the office ID found in the Offices tab or Appwrite Console > Databases > offices.
For HR or Super Admin users, change `employee` to `hr` or `superadmin` and leave `OFFICE_ID` empty.

After creating the employee, the super admin can update the employee role and office assignment in the Employees tab.

---

## Roles

| Role | Page | Permissions |
|---|---|---|
| **Employee** | `/employee` | Check in/out after office location/network verification, view personal history and hours |
| **HR** | `/hr` | Daily attendance table for all employees, check-in/out times, and hours |
| **Super Admin** | `/admin` | Manage offices (create/delete, location, IP, WiFi SSID), manage employee roles, and edit any attendance record |

---

## Project structure

```
app/
  login/           login page
  employee/        employee dashboard
  hr/              HR dashboard
  admin/           super admin dashboard
  api/whoami/      returns the request IP (for office network verification)
lib/
  appwrite.ts      Appwrite SDK setup, types, and helper functions
  geo.ts           distance calculation (Haversine) + browser GPS helper
  wifi-check.ts    public IP verification helper
  useSession.ts    hook for current user session and profile
scripts/
  seed.mjs         Appwrite setup script and initial super admin creation
  add-employee.mjs add a new employee from the terminal
```

---

## Deployment

Vercel is recommended for deploying this Next.js app:

```bash
npx vercel
```

Configure the same `.env.local` variables in Vercel environment variables.
After deployment, add your production domain as a Web Platform in Appwrite Console.

**Note about `/api/whoami`:** On Vercel, the real client IP is available via the `x-forwarded-for` header. If you deploy behind another proxy, make sure the proxy forwards that header.

---

## Optional improvements

- Harden Appwrite collection permissions using **Teams** instead of relying only on app-side role logic.
- Add a self-service employee registration page instead of using the terminal script.
- Add monthly reports or Excel export from the HR dashboard.
- Add Push/Email notifications for repeated absences.
