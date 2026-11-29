# NewGuard

NewGuard is a cybercrime incident reporting and case management information system built with React, Express, and MongoDB. It separates an anonymous public reporting portal from an authenticated staff console for case management, digital evidence integrity verification, append-only custody auditing, and PDF case exports.

## Tech Stack

- Frontend: React 18, Vite 5, Tailwind CSS 3, React Router 6, Axios, Lucide React
- Backend: Node.js, Express 4, Mongoose 8, Multer, PDFKit, `bcryptjs`, `jsonwebtoken`, Helmet, `express-rate-limit`
- Database: MongoDB

## Portals and Routes

Public pages render `ClientHeader.jsx` (linking only to `/homepage`, `/homepage/report`, and `/homepage/track`, with no staff sign-in links). Staff pages render `StaffHeader.jsx` (via `AdminHeader.jsx` and `AnalystHeader.jsx`) and are guarded by `RequireRole` in `frontend/src/App.jsx`. Unauthenticated requests redirect to `/login`; authenticated users opening a route outside their role redirect to their own dashboard.

### Public Portal

| Path | Behavior |
| :--- | :--- |
| `/homepage` | Public landing page with quick tracking lookup, reporting steps, evidence guidelines, and FAQ |
| `/homepage/report` | Anonymous incident report form (optional reporter fields default to `Anonymous`) and evidence upload |
| `/homepage/track` | Public case status lookup by tracking code (`CASE-YYYY-XXXXX`; supports `?trackingId=`) |
| `/` and `*` | Redirects to `/homepage` |
| `/track` | Redirects to `/homepage/track` while preserving query parameters |

### Staff Portal

| Path | Required Role | Behavior |
| :--- | :--- | :--- |
| `/login` | Public (direct URL) | Staff sign-in; accepts a full email or a bare username (appends `@newguard.local` if `@` is omitted) |
| `/analyst` | `INVESTIGATOR`, `ANALYST` | Dashboard listing cases assigned to the signed-in investigator |
| `/analyst/case-update` | `INVESTIGATOR`, `ANALYST` | Case workbench for status updates, notes, evidence verification, and PDF export |
| `/admin` | `ADMIN` | Dashboard listing all cases with assignment and transfer controls |
| `/admin/case-update` | `ADMIN` | Case workbench for any case |
| `/admin/users` | `ADMIN` | Active staff directory, account creation, and account deactivation (`/admin/users/provision` redirects here) |
| `/admin/audit` | `ADMIN` | Global Chain of Custody audit log viewer |

## Core Behavior and Security

- **Authentication and RBAC:** `POST /api/auth/login` verifies `bcryptjs`-hashed passwords and issues a 1-day JWT sent via `Authorization: Bearer <token>`. Any HTTP `401` clears local session storage and logs the user out. `ADMIN` users access all cases, manage staff, and read the global audit log; `INVESTIGATOR` and `ANALYST` users can only access cases assigned to them (unassigned requests return HTTP `403`). Deactivating a staff account revokes active JWTs immediately, unassigns their active cases, and logs a `CUSTODY_TRANSFER` entry per case. Password creation and updates require at least 8 characters and 1 special character.
- **Evidence storage and integrity:** Uploads are stored in `UPLOAD_DIR` with UUID v4 filenames and are never served as static files. Files are hashed on ingestion using streaming Node.js `crypto` SHA-256 and MD5 routines, and authorized staff can re-hash stored files on demand to detect tampering or missing files. Limits (`backend/src/middleware/uploadMiddleware.js`): multipart field `files`, max `10` files per submission, `50 MB` per file, allowed extensions `.png`, `.jpg`, `.jpeg`, `.pdf`, `.docx`, `.pcap`, `.eml`, `.txt`, `.csv`, `.log`, `.zip`.
- **Append-only chain of custody:** Ingestion, previews, downloads, integrity checks, status updates, assignments, transfers, notes, and PDF exports write to `ChainOfCustodyLog`. Mongoose hooks reject updates and deletions on existing log entries.
- **Public tracking privacy:** Public lookups show five stages (`Reported`, `Under Review`, `Investigating`, `Resolved`, `Closed`) and return only sanitized metadata (`trackingId`, `title`, `category`, `status`, `priority`, `incidentDate`, `notes`, `createdAt`, `updatedAt`), never reporter PII, suspect identifiers, or evidence files.
- **PDF export:** Staff can export an A4 PDF (`NewGuard-Case-Report-<trackingId>.pdf`) via PDFKit only when a case is `Resolved` or `Closed` (other statuses return HTTP `409`).
- **HTTP hardening:** Express applies Helmet headers, disables `x-powered-by`, enforces the `CORS_ORIGINS` allowlist, caps request bodies at `1mb`, and applies a global rate limit of 300 requests per 15 minutes across `/api/`.
- **Theming:** Automatic light and dark mode follows the OS/browser preference via Tailwind `darkMode: 'media'` and `@media (prefers-color-scheme: dark)` custom properties in `frontend/src/index.css`. There is no manual theme switcher.

## API Reference

All routes are mounted under `/api` in `backend/server.js`.

### Health

| Method | Path | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Returns service status and ISO timestamp |

### Authentication and Staff (`/api/auth`)

| Method | Path | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Public (20 req / 15 min) | Authenticates active staff and returns JWT + user profile |
| `PUT` | `/api/auth/change-password` | Authenticated staff | Updates the signed-in user's password |
| `POST` | `/api/auth/register` | `ADMIN` | Creates an `INVESTIGATOR` or `ANALYST` account |
| `GET` | `/api/auth/users` | `ADMIN` | Lists active staff accounts with assigned case counts |
| `DELETE` | `/api/auth/users/:id` | `ADMIN` | Deactivates an investigator/analyst and unassigns their cases |

### Incidents and Audit (`/api/incidents`)

| Method | Path | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/incidents` | Public (30 req / 15 min) | Submits a report (`multipart/form-data`, field `files`), hashes uploads, and returns `trackingId` |
| `GET` | `/api/incidents/track/:trackingId` | Public (60 req / 15 min) | Returns sanitized public case status and updates |
| `GET` | `/api/incidents` | `ADMIN`, `INVESTIGATOR`, `ANALYST` | Lists paginated cases (`page`, `limit`, `category`, `status`, `priority`, `trackingId`) |
| `GET` | `/api/incidents/audit` | `ADMIN` | Returns global Chain of Custody logs and incident filter options |
| `PATCH` | `/api/incidents/:id/assign` | `ADMIN` | Assigns or transfers a case (`CASE_ASSIGNMENT` or `CUSTODY_TRANSFER`) |
| `GET` | `/api/incidents/:id` | `ADMIN`, assigned staff | Returns full case details, evidence files, and case custody logs |
| `PATCH` | `/api/incidents/:id/status` | `ADMIN`, assigned staff | Updates case status and logs `STATUS_CHANGE` |
| `POST` | `/api/incidents/:id/notes` | `ADMIN`, assigned staff | Appends a case note and logs `NOTE_ADDED` |
| `GET` | `/api/incidents/:id/dossier` | `ADMIN`, assigned staff | Streams `NewGuard-Case-Report-<trackingId>.pdf` (`Resolved`/`Closed` only) and logs `DOSSIER_EXPORT` |

### Evidence (`/api/evidence`)

| Method | Path | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/evidence/:id/verify` | `ADMIN`, assigned staff | Recomputes SHA-256/MD5 hashes on disk and logs `VERIFY_PASS` or `VERIFY_FAIL` |
| `GET` | `/api/evidence/:id/download` | `ADMIN`, assigned staff | Streams evidence file (`?disposition=inline` logs `VIEW`; default attachment logs `DOWNLOAD`) |

## Repository Structure

```text
NewGuard/
├── backend/
│   ├── samples/               # Seed sample evidence files (.eml, .jpeg)
│   ├── src/
│   │   ├── config/            # db.js, env.js (JWT & upload directory config)
│   │   ├── controllers/       # auth, incident, evidence handlers
│   │   ├── middleware/        # JWT/RBAC auth & Multer upload validation
│   │   ├── models/            # User, Incident, EvidenceFile, ChainOfCustodyLog
│   │   ├── routes/            # /api/auth, /api/incidents, /api/evidence
│   │   ├── services/          # forensicService.js, incidentService.js
│   │   └── utils/             # incidentHelpers, pdfGenerator, trackingIdGenerator
│   ├── test/
│   │   └── api.test.js        # End-to-end API security, RBAC & forensic test suite
│   ├── uploads/               # Runtime evidence storage (git-ignored, keeps .gitkeep)
│   ├── .env.example
│   ├── package.json
│   ├── seed.js
│   └── server.js
├── frontend/
│   ├── public/                # Static assets (favicon.svg)
│   ├── src/
│   │   ├── api/               # axiosClient.js
│   │   ├── Components/        # BrandMark, Elements/, navbar/
│   │   ├── context/           # AuthContext.jsx
│   │   ├── hooks/             # useDialogFocus.js
│   │   ├── pages/             # Admin/, Analyst/, Client/, Log-in.jsx
│   │   ├── utils/             # caseBadges.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── package.json
└── README.md
```

## Setup and Local Development

### Prerequisites

- Node.js 18+
- npm 9+
- MongoDB 6.0+ (local instance, Docker, or MongoDB Atlas)

### Quickstart

1. Clone the repository:

   ```bash
   git clone https://github.com/uno-jerome/NewGuard.git
   cd NewGuard
   ```

2. Install and start MongoDB (if running locally):

   Windows:

   ```powershell
   winget install MongoDB.Server
   net start MongoDB
   ```

   Linux (systemd):

   ```bash
   sudo systemctl start mongod
   ```

3. Install dependencies from the repository root:

   ```bash
   npm install
   npm run install:all
   ```

4. Create `backend/.env` from `backend/.env.example`:

   ```bash
   # Linux, macOS, or PowerShell
   cp backend/.env.example backend/.env

   # Windows Command Prompt
   copy backend\.env.example backend\.env
   ```

5. Seed demo data and start both dev servers:

   ```bash
   npm run seed
   npm run dev
   ```

   Backend runs on `http://localhost:5000`; frontend runs on `http://localhost:5173` (Vite also proxies `/api` to `http://localhost:5000`). On Windows PowerShell, if script execution blocks `npm`, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` or use `npm.cmd run dev`.

### Environment Variables

#### Backend (`backend/.env`)

| Variable | Example / Default | Purpose |
| :--- | :--- | :--- |
| `PORT` | `5000` | Express HTTP server port |
| `MONGO_URI` | `mongodb://localhost:27017/newguard` | MongoDB connection string |
| `JWT_SECRET` | *(required in production)* | Secret for signing/verifying staff JWTs. If unset in non-production, `backend/src/config/env.js` falls back to `newguard_local_dev_only_secret_set_env`; in `NODE_ENV=production`, startup throws if unset. Replace the `.env.example` placeholder before deploying. |
| `UPLOAD_DIR` | `./uploads` | Directory for uploaded evidence files |
| `CORS_ORIGINS` | `http://localhost:5173,http://localhost:3000` | Comma-separated allowed CORS origins |
| `NODE_ENV` | `development` | `production` hides internal 500 details and enforces `JWT_SECRET`; `test` skips auto-starting the HTTP listener |

#### Frontend (`frontend/.env`, optional)

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `VITE_API_URL` | `http://localhost:5000/api` | Base URL used by `frontend/src/api/axiosClient.js` |

### Running Tests

The backend integration test suite (`backend/test/api.test.js`) uses Node's built-in test runner against MongoDB and expects the seeded demo accounts to exist. Run `npm run seed` first, then:

```bash
npm test --prefix backend
```

### npm Scripts

| Location | Command | Action |
| :--- | :--- | :--- |
| Root | `npm run dev` | Starts backend and frontend dev servers concurrently |
| Root | `npm run seed` | Resets collections and seeds demo staff accounts and sample cases |
| Root | `npm run install:all` | Installs dependencies in `backend/` and `frontend/` |
| `backend/` | `npm start` | Runs `node server.js` |
| `backend/` | `npm run dev` | Runs `nodemon server.js` |
| `backend/` | `npm run seed` | Runs `node seed.js` |
| `backend/` | `npm test` | Runs `node --test test/api.test.js` |
| `frontend/` | `npm run dev` | Starts the Vite dev server on port `5173` |
| `frontend/` | `npm run build` | Builds the production bundle into `frontend/dist` |
| `frontend/` | `npm run preview` | Previews the production Vite build locally |

## Seeded Demo Accounts and Sample Cases

Sign in at `http://localhost:5173/login`:

| Role | Name | Email | Password |
| :--- | :--- | :--- | :--- |
| `ADMIN` | System Administrator | `admin@newguard.local` | `Admin123!` |
| `INVESTIGATOR` | Forensic Analyst | `analyst@newguard.local` | `Analyst123!` |

Both seeded cases are assigned to `Forensic Analyst` (`analyst@newguard.local`) with initial `INGESTION` custody entries:

| Tracking Code | Title | Category | Status | Priority | Estimated Loss | Evidence File |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `CASE-2026-00001` | Targeted Spear Phishing Campaign | Phishing | `Investigating` | `HIGH` | `PHP 15,000.00` | `phishing_sample_payload.eml` |
| `CASE-2026-00002` | GCash Online Payment Scam | Financial Fraud | `Under Review` | `MEDIUM` | `PHP 100.00` | `gcash_payment_receipt.jpeg` |
