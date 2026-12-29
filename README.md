# TeamPulse — Employee Management System

A full-stack MERN employee management system with role-based access (Admin / Employee), attendance tracking, leave management, payroll with printable payslips, task tracking, and an **AI-powered performance analysis** built on Google Gemini.

**Live demo:** https://teampulse-jet.vercel.app
**API:** https://teampulse-8jli.onrender.com

> The backend runs on Render's free plan, so the first request after inactivity can take 30-50 seconds to wake up.

## Demo accounts

| Role | Email | Password |
|------|-------|----------|
| Admin | `demo.admin@example.com` | `Demo@12345` |
| Employee | `demo.employee@example.com` | `Demo@12345` |

Choose the matching portal (Admin Portal / Employee Portal) on the login screen. There is no public sign-up by design: accounts are created by an admin

## Features

**Authentication and security**
- JWT authentication with bcrypt password hashing
- Role-based access control: Admin and Employee portals, protected on both client and server
- Admin creates employees with a temporary password; the employee must set a new one on first login
- The server blocks every API (except change-password) until the temporary password is changed

**Admin**
- Employee CRUD with profile photo upload
- Attendance overview, leave approval / rejection
- Task assignment with due dates
- Payroll: generate payslips per employee and month
- Company settings: company name, office start time, late grace minutes, full-day hours
- Dashboard with company-wide stats

**Employee**
- Check-in / check-out (late and half-day detection from company settings, in a configurable timezone)
- Apply for leave and track status
- View assigned tasks and update progress
- View and print payslips as PDF (browser Print, Save as PDF)
- Personal performance page

**AI performance analysis**
- Performance score = 40% attendance + 40% on-time task completion + 20% leave discipline (weights are rescaled over the parts that have data)
- Google Gemini turns the numbers into a short written insight
- Rule-based fallback if the AI is unavailable, plus a 1-hour in-memory cache to limit API calls

## Tech stack

| Layer | Tech |
|-------|------|
| Client | React, Vite, React Router, Tailwind CSS v4, lucide-react, react-hot-toast |
| Server | Node.js, Express 5 (ESM), Mongoose, JSON Web Tokens, bcryptjs |
| Database | MongoDB Atlas |
| AI | Google Gemini (`@google/genai`) |
| Media | Cloudinary (browser uploads directly using a server-signed signature) |
| DevOps | Docker, GitHub Actions CI, Vercel (client), Render (server) |

## Architecture notes

- **Direct-to-Cloudinary uploads:** the server only signs the upload request and stores the resulting URL. Image bytes never pass through the API, and the server checks that the URL belongs to its own Cloudinary account.
- **Timezone-safe attendance:** each day is keyed as `YYYY-MM-DD` in the configured timezone, with a unique index so there is one record per employee per day.
- **Testable scoring:** the performance formula is a pure function (`server/utils/performanceScore.js`) covered by unit tests.
- **CI:** every push runs a server syntax check, an import-resolution check (catches file-name case bugs that only break on Linux), unit tests, a client build and a Docker build.

## Project structure

```
teampulse/
├── client/                 # React + Vite app
│   └── src/
│       ├── components/     # Sidebar, ProtectedRoute, ...
│       ├── pages/
│       └── api.js          # fetch helper (adds Bearer token, handles 401/403)
├── server/
│   ├── controllers/
│   ├── models/
│   ├── routes/
│   ├── middleware/         # protect, adminOnly
│   ├── utils/              # performanceScore, companySettings
│   ├── scripts/seedAdmin.js
│   ├── tests/
│   └── Dockerfile
└── .github/workflows/ci.yml
```

## Run locally

**Prerequisites:** Node.js 20+, a MongoDB Atlas database, a Cloudinary account, a Gemini API key.

```bash
git clone https://github.com/monukumar123783/teampulse.git
cd teampulse
```

**Server**

```bash
cd server
npm install
```

Create `server/.env` (no quotes, no spaces around `=`):

```
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=a_long_random_string
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=choose_a_strong_password
GEMINI_API_KEY=your_gemini_key
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
CLIENT_URL=http://localhost:5173
TIMEZONE=Asia/Kolkata
```

Optional: `GEMINI_MODEL`, `COMPANY_NAME`, `OFFICE_START`, `LATE_GRACE_MIN`, `FULL_DAY_HOURS`.

```bash
node scripts/seedAdmin.js   # creates the first admin
npm run dev                 # http://localhost:4000
npm test                    # unit tests
```

**Client**

```bash
cd client
npm install
```

Create `client/.env`:

```
VITE_BACKEND_URL=http://localhost:4000
```

```bash
npm run dev                 # http://localhost:5173
```

Log in through the Admin Portal with `ADMIN_EMAIL` / `ADMIN_PASSWORD`, then add employees from **Employees > Add Employee**.

## Deployment

- **Client:** Vercel, root directory `client`, env `VITE_BACKEND_URL` set to the API URL
- **Server:** Render (Docker), root directory `server`, same env vars as above, with `CLIENT_URL` set to the Vercel URL
- **Database:** MongoDB Atlas

See [DEPLOY.md](DEPLOY.md) for the step-by-step guide.

## Credits

Built on top of the GreatStack MERN employee-management tutorial. Added on top of it: JWT auth with role-based access and forced first-login password change, Cloudinary signed uploads, task tracking, AI performance scoring with Gemini, company settings, payroll and payslip improvements, Docker, unit tests and CI.
