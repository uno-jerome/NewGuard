# NewGuard

NewGuard is a cybercrime incident reporting and case management information system built with React, Express, and MongoDB. It separates a public citizen reporting portal from an authenticated staff console for case management, digital evidence integrity checks, append-only custody auditing, and PDF case exports.

## Capabilities

- Anonymous incident intake: Citizens submit cybercrime reports without creating an account. Name and contact fields are optional and default to `Anonymous` when left blank. Each submission returns a tracking code (`CASE-YYYY-XXXXX`) for follow-up.
- Evidence fingerprinting and verification: Uploaded files are hashed on ingestion using streaming Node.js `crypto` SHA-256 and MD5 routines. Authorized staff can re-hash stored files on demand against their original SHA-256 baseline to detect tampering or missing files.
- Append-only chain of custody: Evidence ingestion, previews, downloads, integrity checks, status changes, case assignments, custody transfers, notes, and PDF exports write to `ChainOfCustodyLog`. Mongoose middleware hooks reject updates and deletions on existing log records.
- Public status tracking: Citizens check report progress with a tracking code across five stages (`Reported`, `Under Review`, `Investigating`, `Resolved`, `Closed`). The public endpoint returns only status metadata, `updatedAt` timestamps, and investigator updates, with no reporter personal details or suspect identifiers exposed.
- Staff case management: Administrators view all cases, assign or transfer ownership to active investigators, update statuses, add notes, inspect the global audit log, and export case reports. Investigators view and manage only the cases assigned to them.
- Staff account management: Administrators list active staff with assigned case counts, create `INVESTIGATOR` or `ANALYST` accounts, and deactivate accounts. Deactivating an account automatically unassigns that user's active cases and records a `CUSTODY_TRANSFER` log entry for each affected case. Authenticated staff can change their own passwords.
- PDF case report export: Authorized staff can export a formatted A4 PDF summary for resolved or closed cases via PDFKit.
- Automatic light and dark theming: The interface follows the OS and browser color preference through `<meta name="color-scheme" content="light dark">`, Tailwind `darkMode: 'media'`, and CSS custom properties inside `@media (prefers-color-scheme: dark)` in `frontend/src/index.css`. There is no manual theme switcher.

## Tech Stack

- Frontend: React 18, Vite 5, Tailwind CSS 3, React Router 6, Axios, Lucide React
- Backend: Node.js, Express 4, Mongoose 8, Multer, PDFKit, `bcryptjs`, `jsonwebtoken`, Helmet, `express-rate-limit`
- Database: MongoDB

## Route and Portal Separation

Public pages render `ClientHeader.jsx`, which links only to `/homepage`, `/homepage/report`, and `/homepage/track` and contains no staff sign-in links. Staff pages render `StaffHeader.jsx` (wrapped by `AdminHeader.jsx` and `AnalystHeader.jsx`) and require an authenticated session validated by `RequireRole` in `frontend/src/App.jsx`. Unauthenticated requests redirect to `/login`; authenticated users who open a route outside their role redirect to their own dashboard.

### Public Portal Routes

| Path | Behavior |
| :--- | :--- |
| `/homepage` | Public landing page with quick tracking lookup, reporting steps, evidence guidelines, and FAQ |
| `/homepage/report` | Anonymous cybercrime report form and evidence file upload |
| `/homepage/track` | Public case status lookup by tracking code (`?trackingId=` query parameter supported) |
| `/` and `*` | Redirects to `/homepage` |
| `/track` | Redirects to `/homepage/track` while preserving query parameters |

### Staff Portal Routes

| Path | Required Role | Behavior |
| :--- | :--- | :--- |
| `/login` | Public (direct URL) | Staff sign-in form; accepts a full email or a bare username (appends `@newguard.local` if `@` is omitted) |
| `/analyst` | `INVESTIGATOR`, `ANALYST` | Investigator dashboard showing assigned cases |
| `/analyst/case-update` | `INVESTIGATOR`, `ANALYST` | Investigator case workbench for status updates, notes, evidence checks, and PDF export |
| `/admin` | `ADMIN` | Admin dashboard showing all cases and assignment controls |
| `/admin/case-update` | `ADMIN` | Admin case workbench for any case |
| `/admin/users` | `ADMIN` | Active staff directory, account creation, and account deactivation (`/admin/users/provision` redirects here) |
| `/admin/audit` | `ADMIN` | Global Chain of Custody audit log viewer |

## Security, RBAC, and Validation Rules

- Authentication and sessions: `POST /api/auth/login` verifies `bcryptjs`-hashed passwords (10 salt rounds) and signs a 1-day JWT with `JWT_SECRET`. The frontend stores the token under `newguard_token` and attaches `Authorization: Bearer <token>` via Axios interceptors. Any HTTP `401` response clears local session storage and triggers logout.
- Role-based access and case ownership:
  - `ADMIN` users can access all incidents, assign or transfer cases, manage staff accounts, and read the global audit log.
  - `INVESTIGATOR` and `ANALYST` users see only incidents where `assignedTo` matches their user ID. Requests from an investigator or analyst to view, update, add notes, export PDFs, verify evidence, or download evidence for an unassigned case return HTTP `403`.
- Non-public evidence storage: Uploaded files are written to `UPLOAD_DIR` (`./uploads` by default, ignored by Git) with UUID v4 filenames (`<uuid><ext>`). The backend does not serve `uploads/` as static files; every preview or download goes through `GET /api/evidence/:id/download` with JWT auth, role and assignment checks, and custody logging (`VIEW` for `?disposition=inline`, `DOWNLOAD` for attachments).
- HTTP protection and rate limiting: Express applies Helmet headers, disables `x-powered-by`, enforces a `CORS_ORIGINS` allowlist, limits JSON and URL-encoded bodies to `1mb`, and rate-limits requests per 15-minute window: 300 requests across `/api/`, 20 requests on `POST /api/auth/login`, 30 requests on `POST /api/incidents`, and 60 requests on `GET /api/incidents/track/:trackingId`.
- Staff password policy: Creating a staff account (`POST /api/auth/register`) and changing a password (`PUT /api/auth/change-password`) both require at least 8 characters and at least 1 special character matching `/[^A-Za-z0-9]/`.
- File upload limits (`backend/src/middleware/uploadMiddleware.js`):
  - Multipart field name: `files`
  - Max files per submission: `10`
  - Max file size: `50 MB` per file
  - Accepted extensions (case-insensitive): `.png`, `.jpg`, `.jpeg`, `.pdf`, `.docx`, `.pcap`, `.eml`, `.txt`, `.csv`, `.log`, `.zip`
- PDF export gating (`backend/src/controllers/incidentController.js`, `backend/src/utils/pdfGenerator.js`):
  - Only cases with status `Resolved` or `Closed` can be exported; other statuses return HTTP `409`.
  - Downloaded file name: `NewGuard-Case-Report-<trackingId>.pdf`.
  - Financial loss values format with the `PHP ` prefix (for example, `PHP 15,000.00`).
  - Exported PDFs include incident metadata, citizen narrative, suspect information, evidence manifest (SHA-256 and MD5 hashes), chain of custody audit trail, and case notes. Each export records a `DOSSIER_EXPORT` log entry.

## API Reference

All routes are mounted under `/api` in `backend/server.js`.

### Health

| Method | Path | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Returns service status and ISO timestamp |

### Authentication and Staff Accounts (`/api/auth`)

| Method | Path | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Public (20 req / 15 min) | Authenticates active staff and returns a JWT and user profile |
| `PUT` | `/api/auth/change-password` | Authenticated staff | Changes the signed-in user's password (enforces password policy) |
| `POST` | `/api/auth/register` | `ADMIN` | Creates an `INVESTIGATOR` or `ANALYST` account (enforces password policy) |
| `GET` | `/api/auth/users` | `ADMIN` | Lists active staff accounts with their assigned case counts |
| `DELETE` | `/api/auth/users/:id` | `ADMIN` | Deactivates an active investigator or analyst and unassigns their cases |

### Incidents and Audit (`/api/incidents`)

| Method | Path | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/incidents` | Public (30 req / 15 min) | Submits a report (`multipart/form-data`, up to 10 files in `files`), computes hashes, and returns `trackingId` |
| `GET` | `/api/incidents/track/:trackingId` | Public (60 req / 15 min) | Returns sanitized public status (`trackingId`, `title`, `category`, `status`, `priority`, `incidentDate`, `notes`, `createdAt`, `updatedAt`) |
| `GET` | `/api/incidents` | `ADMIN`, `INVESTIGATOR`, `ANALYST` | Lists paginated cases (`page`, `limit`, `category`, `status`, `priority`, `trackingId`); investigators see only assigned cases |
| `GET` | `/api/incidents/audit` | `ADMIN` | Returns the global Chain of Custody log entries and incident filter options |
| `PATCH` | `/api/incidents/:id/assign` | `ADMIN` | Assigns or transfers a case to an active investigator or analyst (`CASE_ASSIGNMENT` or `CUSTODY_TRANSFER`) |
| `GET` | `/api/incidents/:id` | `ADMIN`, assigned `INVESTIGATOR`/`ANALYST` | Returns full case details, evidence files, and case custody logs |
| `PATCH` | `/api/incidents/:id/status` | `ADMIN`, assigned `INVESTIGATOR`/`ANALYST` | Updates case status and logs `STATUS_CHANGE` |
| `POST` | `/api/incidents/:id/notes` | `ADMIN`, assigned `INVESTIGATOR`/`ANALYST` | Appends a case note and logs `NOTE_ADDED` |
| `GET` | `/api/incidents/:id/dossier` | `ADMIN`, assigned `INVESTIGATOR`/`ANALYST` | Streams `NewGuard-Case-Report-<trackingId>.pdf` for `Resolved` or `Closed` cases and logs `DOSSIER_EXPORT` |

### Evidence (`/api/evidence`)

| Method | Path | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/evidence/:id/verify` | `ADMIN`, assigned `INVESTIGATOR`/`ANALYST` | Recomputes SHA-256 and MD5 hashes on disk, updates verification state, and logs `VERIFY_PASS` or `VERIFY_FAIL` |
| `GET` | `/api/evidence/:id/download` | `ADMIN`, assigned `INVESTIGATOR`/`ANALYST` | Streams the stored evidence file (`?disposition=inline` logs `VIEW`; default attachment logs `DOWNLOAD`) |

## Repository Structure

```text
NewGuard/
├── backend/
│   ├── samples/
│   │   ├── sample_seed_phish_payload.eml
│   │   └── seed_gcash_receipt_scam.jpeg
│   ├── src/
│   │   ├── config/
│   │   │   └── db.js
│   │   ├── controllers/
│   │   │   ├── authController.js
│   │   │   ├── evidenceController.js
│   │   │   └── incidentController.js
│   │   ├── middleware/
│   │   │   ├── authMiddleware.js
│   │   │   └── uploadMiddleware.js
│   │   ├── models/
│   │   │   ├── ChainOfCustodyLog.js
│   │   │   ├── EvidenceFile.js
│   │   │   ├── Incident.js
│   │   │   └── User.js
│   │   ├── routes/
│   │   │   ├── authRoutes.js
│   │   │   ├── evidenceRoutes.js
│   │   │   └── incidentRoutes.js
│   │   ├── services/
│   │   │   ├── forensicService.js
│   │   │   └── incidentService.js
│   │   └── utils/
│   │       ├── incidentHelpers.js
│   │       ├── pdfGenerator.js
│   │       └── trackingIdGenerator.js
│   ├── uploads/                       # Runtime evidence storage (git-ignored)
│   ├── .env.example
│   ├── package.json
│   ├── seed.js
│   └── server.js
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── api/
│   │   │   └── axiosClient.js
│   │   ├── Components/
│   │   │   ├── Elements/
│   │   │   │   ├── AddNewStaff.jsx
│   │   │   │   ├── auditInspect.jsx
│   │   │   │   ├── ProgressStepper.jsx
│   │   │   │   └── SessionProvisonLog.jsx
│   │   │   ├── navbar/
│   │   │   │   ├── AdminHeader.jsx
│   │   │   │   ├── AnalystHeader.jsx
│   │   │   │   ├── ClientHeader.jsx
│   │   │   │   └── StaffHeader.jsx
│   │   │   └── BrandMark.jsx
│   │   ├── context/
│   │   │   └── AuthContext.jsx
│   │   ├── hooks/
│   │   │   └── useDialogFocus.js
│   │   ├── pages/
│   │   │   ├── Admin/
│   │   │   │   ├── AdminCaseUpdate.jsx
│   │   │   │   ├── AdminDashboard.jsx
│   │   │   │   ├── AuditLog.jsx
│   │   │   │   └── UserManament.jsx
│   │   │   ├── Analyst/
│   │   │   │   ├── AnalystCaseUpdate.jsx
│   │   │   │   └── AnalystDashboard.jsx
│   │   │   ├── Client/
│   │   │   │   ├── Home.jsx
│   │   │   │   ├── IncidentReport.jsx
│   │   │   │   └── TrackReport.jsx
│   │   │   └── Log-in.jsx
│   │   ├── utils/
│   │   │   └── caseBadges.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   └── vite.config.js
├── package.json
└── README.md
```

## Setup and Local Development

### Prerequisites

- Node.js 18 or higher
- npm 9 or higher
- MongoDB 6.0 or higher (local server, Docker, or MongoDB Atlas)

### 1. Start MongoDB

Windows:

```powershell
winget install MongoDB.Server
net start MongoDB
```

Linux (systemd):

```bash
sudo systemctl start mongod
```

### 2. Install Dependencies

Run from the repository root:

```bash
npm install
npm run install:all
```

### 3. Configure Environment Variables

Copy `backend/.env.example` to `backend/.env`:

```bash
# Linux, macOS, or PowerShell
cp backend/.env.example backend/.env

# Windows Command Prompt
copy backend\.env.example backend\.env
```

#### Backend (`backend/.env`)

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `PORT` | `5000` | Express HTTP server port |
| `MONGO_URI` | `mongodb://localhost:27017/newguard` | MongoDB connection string |
| `JWT_SECRET` | `supersecretjwtkey_change_in_production` | Secret used to sign and verify staff JWT tokens (replace in production) |
| `UPLOAD_DIR` | `./uploads` | Directory where uploaded evidence files are stored |
| `CORS_ORIGINS` | `http://localhost:5173,http://localhost:3000` | Comma-separated list of allowed CORS origins |
| `NODE_ENV` | `development` | Set to `production` to hide internal 500 error details, or `test` to skip auto-starting the server |

#### Frontend (`frontend/.env`, optional)

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `VITE_API_URL` | `http://localhost:5000/api` | Base URL for Axios API requests (`frontend/src/api/axiosClient.js`) |

Vite also proxies `/api` to `http://localhost:5000` during development (`frontend/vite.config.js`).

### 4. Seed MongoDB

```bash
npm run seed
```

`backend/seed.js` clears the `users`, `incidents`, and `evidencefiles` collections, drops `chainofcustodylogs`, copies the two sample files from `backend/samples/` into `UPLOAD_DIR`, computes their SHA-256 and MD5 hashes, and inserts the demo staff accounts and two sample cases.

### 5. Run the Application

```bash
npm run dev
```

This starts the backend on `http://localhost:5000` and the frontend on `http://localhost:5173`.

On Windows PowerShell, if script execution blocks `npm`, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` or invoke `npm.cmd run dev`.

### npm Scripts

| Location | Command | Action |
| :--- | :--- | :--- |
| Root | `npm run dev` | Starts backend and frontend dev servers concurrently |
| Root | `npm run seed` | Runs `backend/seed.js` to reset and populate demo data |
| Root | `npm run install:all` | Installs dependencies in both `backend/` and `frontend/` |
| `backend/` | `npm start` | Runs `node server.js` |
| `backend/` | `npm run dev` | Runs `nodemon server.js` |
| `backend/` | `npm run seed` | Runs `node seed.js` |
| `frontend/` | `npm run dev` | Starts the Vite dev server on port `5173` |
| `frontend/` | `npm run build` | Builds the production frontend bundle into `frontend/dist` |
| `frontend/` | `npm run preview` | Previews the production Vite build locally |

## Seeded Demo Accounts and Sample Cases

### Staff Login Credentials (`backend/seed.js`)

Sign in at `http://localhost:5173/login`:

| Role | Name | Email | Password |
| :--- | :--- | :--- | :--- |
| `ADMIN` | System Administrator | `admin@newguard.local` | `Admin123!` |
| `INVESTIGATOR` | Forensic Analyst | `analyst@newguard.local` | `Analyst123!` |

### Seeded Cases

Both sample cases are assigned to `Forensic Analyst` (`analyst@newguard.local`) and include initial `INGESTION` custody entries:

| Tracking Code | Title | Category | Status | Priority | Estimated Loss | Evidence File |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `CASE-2026-00001` | Targeted Spear Phishing Campaign | Phishing | `Investigating` | `HIGH` | `PHP 15,000.00` | `phishing_sample_payload.eml` |
| `CASE-2026-00002` | GCash Online Payment Scam | Financial Fraud | `Under Review` | `MEDIUM` | `PHP 100.00` | `gcash_payment_receipt.jpeg` |
