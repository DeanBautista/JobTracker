# Job Tracker

Track every job application from wishlist to offer, with a Kanban board, smart reminders, and a funnel dashboard.

**Live demo:** https://job-tracker-six-tan.vercel.app · click **Try demo** (no sign-up needed)
**Demo recording:** [Watch the demo](https://github.com/user-attachments/assets/e337365d-b9f9-45e5-8f1b-fe670513758a)

![Screenshot of the board](https://github.com/user-attachments/assets/56071cac-4062-44f0-a32a-4e7a7edf90fc)

## What it does
- Sign in with email and password, Google or GitHub. Email verification and password reset.
- Kanban board: drag a job between 9 stages. Every move is recorded.
- List with filters, search, sorting and CSV export.
- Job detail: notes, timeline, resume and cover letter files, interviews, reminders.
- Dashboard: funnel, response rate, weekly applications against a goal.
- Reminders: automatic follow-up, interview and deadline reminders, plus a bell.
- Archive, Trash (30 days) and restore.

## Tech stack

| Area | Technology | Used for |
|---|---|---|
| Front end | React 19, Vite 8 | SPA and build tooling |
| | React Router 7, TanStack Query 5 | Routing and server state |
| | Tailwind CSS 4, dnd-kit, Axios | Styling, drag-and-drop board, API calls |
| Back end | Node.js, Express 5 | REST API |
| | JWT, bcryptjs, cookie-parser | Auth, password hashing, cookies |
| | Multer, CORS | File uploads, cross-origin access |
| Database | MySQL 8, Knex, mysql2 | 14 tables, migrations, queries |
| File storage | Cloudinary | Resumes and cover letters (private) |
| Email | Brevo | Email Verification, password reset |
| Hosting | Vercel | Front end and demo |
| Tests / CI | Jest, Supertest, ESLint | API tests and linting |

## Architecture
![Diagram: browser → app → MySQL, file storage, email, background worker](https://github.com/user-attachments/assets/0c88c7fc-d9c9-42fc-a723-bb62224136ff)

## Database
14 MySQL tables, shown here by area.

### Accounts and sign-in
```mermaid
erDiagram
  users ||--o| user_settings : has
  users ||--o{ user_tokens : has
  users ||--o{ sessions : has
  users ||--o{ oauth_accounts : links
```

### Job applications
```mermaid
erDiagram
  users ||--o{ companies : owns
  users ||--o{ applications : owns
  users ||--o{ documents : uploads
  companies ||--o{ applications : receives
  applications ||--o{ status_history : records
  applications ||--o{ application_notes : has
  applications ||--o{ application_documents : attaches
  documents ||--o{ application_documents : "used in"
```

### Interviews and reminders
```mermaid
erDiagram
  applications ||--o{ interviews : schedules
  applications ||--o{ reminders : has
  applications ||--o{ notifications : about
  interviews |o--o{ reminders : triggers
  reminders |o--o{ notifications : sends
```

`reminders` and `notifications` also belong to `users`.

[See all columns](docs/database-map.md)

## Decisions worth knowing
1. **`status_history` table.** Every stage change is stored as its own row, so the funnel and "time in stage" can be computed. A single status column only shows where a job is now, not how it got there.
2. **Per-user data isolation.** Every query filters by user; other people's records return 404.
3. **Secure file downloads.** Private storage, owner check, short-lived links, real file-type check, random storage keys.
4. **Time handling.** All times are stored in UTC and shown in the user's timezone.
5. **Auth.** Hashed passwords, refresh tokens stored as hashes, single-use expiring email links, login lockout, safe account linking for Google and GitHub.
6. **Performance.** [Indexes added; query time before X ms → after Y ms on 10,000 jobs, verified with EXPLAIN.]

## Not included
Left out on purpose to keep the scope finishable:

- **Reminder snooze**: reminders can be marked done or edited, not snoozed.
- **Email notifications and digest**: reminders show in the app only. Emails are used only for verification and password reset.
- **Data export**: no CSV or JSON download.
- **Connect/disconnect Google or GitHub in Settings**: OAuth is for sign-in only.
- **Dashboard drill-down**: clicking a chart bar doesn't filter the list.
- **Files library page**: documents are managed per job.

Not planned:
- Import from CSV or LinkedIn
- Calendar sync (Google/Outlook)
- Reading job emails automatically
- Browser extension to save jobs
- Two-factor authentication
- Teams or shared boards
- Multiple languages
- Mobile app or offline mode
- Real-time updates across tabs or devices

## Run it locally

Prerequisites: Node.js 20, pnpm, and MySQL 8 running locally.

```bash
git clone https://github.com/DeanBautista/jobtracker.git
cd jobtracker

cp server/.env.example server/.env
# fill in the server values below

cd server
pnpm install --frozen-lockfile
pnpm migrate
pnpm seed:demo
pnpm dev
```

In a second terminal:

```bash
cd jobtracker/client
pnpm install --frozen-lockfile
pnpm dev
```

Open http://localhost:5173. The client runs on port 5173 and proxies `/api` to http://localhost:5000.

### Environment variables

**Server (`server/.env`)**

| Name | What it's for |
|---|---|
| `PORT` | Server port; defaults to `5000` |
| `NODE_ENV` | Use `development` locally |
| `DB_HOST` / `DB_PORT` | MySQL host and port; defaults to `127.0.0.1:3306` |
| `DB_USER` / `DB_PASSWORD` | MySQL username and password |
| `DB_NAME` | MySQL database name, such as `job_tracker` |
| `CLIENT_URL` | Client origin allowed by CORS; use `http://localhost:5173` |
| `ACCESS_TOKEN_SECRET` | Secret for signing short-lived access tokens |
| `DEMO_EMAIL` | Optional demo account email; defaults to `demo.account@gmail.com` |
| `BREVO_API_KEY` | Optional Brevo API key for verification and password-reset email |
| `MAIL_FROM` / `MAIL_FROM_NAME` | Sender address and display name for email |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google OAuth sign-in credentials |
| `GOOGLE_REDIRECT_URI` | Google callback; use `http://localhost:5000/api/auth/google/callback` |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | GitHub OAuth sign-in credentials |
| `GITHUB_REDIRECT_URI` | GitHub callback; use `http://localhost:5000/api/auth/github/callback` |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_KEY` / `CLOUDINARY_SECRET` | Cloudinary private file storage credentials |

Generate `ACCESS_TOKEN_SECRET` with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Without `BREVO_API_KEY`, verification and reset links are logged by the server instead of emailed.

**Client (`client/.env`)**

| Name | What it's for |
|---|---|
| `VITE_API_URL` | API base URL; use `/api` for the local Vite proxy |
| `VITE_PROXY_TARGET` | Optional server target for the Vite proxy; defaults to `http://localhost:5000` |

## Tests

**Run them**

Prerequisites: Node.js 20 and pnpm 10.

```bash
cd server
pnpm install --frozen-lockfile
pnpm test
```

For a single-worker run:

```bash
pnpm test -- --runInBand
```

MySQL does **not** need to be running. The Jest setup mocks the database, email service, OAuth, and file storage.

The test suite currently contains 18 test suites and 433 passing tests. It covers the server API only; there is no client-side test suite or browser end-to-end test suite.

To run linting:

```bash
pnpm run lint
```

**What's covered**
| Area | What is tested |
|---|---|
| API basics | Health success and database-failure responses, unknown routes, missing `/api` prefix |
| Signup and accounts | Validation, duplicate email, timezone capture, verification email, account deletion |
| Sessions | Login and lockout, access tokens, refresh rotation, logout, revoked and expired sessions |
| Email authentication | Email verification, resend cooldown, forgot-password cooldown, reset-password validation |
| OAuth | Google and GitHub sign-in, state verification, denied/cancelled flows, timezone capture, verified-email requirements |
| Auth | Signup, verify email, login, lockout after 5 fails, reset password, OAuth linking rules |
| Stage changes | History row created, dates set, closing rules, Accepted only from Offer |
| Settings | Profile updates, preferences, reminder settings, password changes, OAuth-only password setup |
| Jobs | Create, update, delete, duplicate detection, list/filter/search/sort, pagination, CSV export |
| Job details | Notes, interviews, reopening cancelled interviews, timelines, next-up data |
| Reminders | Create, update, dismiss, restore, delete, general and job-linked reminders, timezone conversion |
| Automatic reminders | Interview, follow-up and deadline scheduling, rescheduling, removal and lead-time behavior |
| Dashboard | Funnel, weekly applications, breakdown, current/previous stats, range handling, upcoming interviews |
| Documents | Upload limits, MIME/filename handling, attachments, private downloads, removal and cleanup |
| Storage cleanup | Deleted, unused and orphaned files, failed database/storage operations |
| CSV security | BOM/CRLF formatting, null values, labels, formula-injection protection |
| Trash and archive | 30-day purge, restore, read-only archived jobs, permanent deletion and file cleanup |
| Access control | Owned resources only; unauthorized reads and edits return 404 |
| Timezone | DST gaps and repeated times, local day boundaries, calendar differences, period ranges and week starts |
| Demo | Demo sign-in and demo-data reset restrictions |
| Reminder preferences | Disabled reminder categories and fallback behavior |

## Project structure

```text
jobtracker/
├── client/
│   └── src/
│       ├── app/                 # App shell, page layout and router
│       ├── assets/              # Static images and bundled assets
│       ├── components/          # Shared UI components
│       ├── context/             # React context providers
│       ├── features/            # Feature modules
│       │   ├── auth/
│       │   ├── board/
│       │   ├── dashboard/
│       │   ├── job-detail/
│       │   ├── jobs/
│       │   ├── landing/
│       │   ├── onboarding/
│       │   ├── reminders/
│       │   ├── settings/
│       │   └── trash/
│       ├── hooks/               # Shared React hooks
│       ├── lib/                 # API client and shared utilities
│       ├── styles/              # Global and feature styles
│       └── main.jsx             # Client entry point
│
├── server/
│   └── src/
│       ├── __test__/            # Jest and Supertest suite
│       ├── controllers/         # Request handlers
│       ├── db/
│       │   ├── migrations/      # Knex migrations
│       │   ├── demoSeed.js
│       │   ├── knex.js
│       │   └── schema.sql
│       ├── middleware/          # Authentication, upload and error handling
│       ├── models/              # Database queries
│       ├── routes/              # Express route definitions
│       ├── scripts/             # Demo seeding and maintenance scripts
│       ├── utils/               # Shared server helpers
│       ├── validators/          # Request validation
│       ├── app.js               # Express app setup
│       └── server.js            # Server entry point
│
├── docs/
│   └── database-map.md
├── vercel.json
└── README.md
```

## Roadmap
1. **API rate limiting** on all endpoints, with stricter limits on login, signup and password reset.

2. **Browser extension.** Save a job posting in one click, with title, company and link filled in, and a warning if it's already saved.

3. **Calendar sync.** Add interviews and deadlines to Google Calendar.

© 2026 Dean Paolo Bautista. All rights reserved.