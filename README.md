# HealthTrack

HealthTrack is a patient symptom tracking application. Patients can record how they feel, review their history, follow changes in severity, and prepare a summary for their healthcare provider.

The application includes a responsive React interface, an Express API, and a persistent SQLite database. Each signed-in patient has a separate symptom history.

## Quick start

**Prerequisites:** Node.js 24 or newer and npm.

From the project directory:

```sh
npm ci
npm run db:seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and select **Explore the demo**, or create a new account to start with an empty history.

### Demo account

| Name       | Email                         | Password           |
| ---------- | ----------------------------- | ------------------ |
| Ravi Kiran | `ravi.kiran@healthtrack.demo` | `HealthTrack!2026` |

The seed command creates the fictional demo account and 16 entries at unique timestamps across the previous 30 days. Running it again preserves existing entries and credentials. All sample patients and symptom descriptions are fictional; these public demo credentials should only be used with sample data.

The database is created automatically at `data/healthtrack.sqlite`. Records, profiles, and sessions remain available after restarting the application. The database file is excluded from Git.

### Configuration

Copy `.env.example` to `.env` if you want to change the defaults:

| Variable        | Default                     | Purpose                                  |
| --------------- | --------------------------- | ---------------------------------------- |
| `PORT`          | `3000`                      | Local server port                        |
| `DATABASE_PATH` | `./data/healthtrack.sqlite` | SQLite file location                     |
| `COOKIE_SECURE` | `false`                     | Set to `true` when serving through HTTPS |

The server binds to `127.0.0.1`. The browser and API use the same origin.

### Production build

```sh
npm run build
npm start
```

The build checks TypeScript, compiles the server to `dist-server/`, and builds the frontend to `dist/`. The start command serves the compiled application locally.

## Features

- **Symptom logging:** choose a category, describe the symptom, select severity from 1 to 10, and record when it happened.
- **Chronological history:** view entries from oldest to newest, with search, category filters, and pagination.
- **Severity trends:** switch between seven-day and 30-day views of average daily severity. Unlogged days remain unscored.
- **Health insights:** review symptom frequency and average severity by category.
- **Care summary:** review the last 30 days, print or save a PDF through the browser, and export records as CSV.
- **Patient accounts:** register, sign in, sign out, update profile details, and change passwords. Patients can only access their own records.
- **Submission feedback:** validation messages, pending states, and connection-error feedback that preserves the draft.

The layout adapts to desktop and mobile screens. Pages have distinct URLs and support direct links, refresh, and browser Back/Forward. The HealthTrack logo returns to Overview.

## Assignment requirements

| Requirement                                              | Implementation                                                     | Verification                                                                                            |
| -------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| Store patient ID, description, severity, and timestamp   | SQLite symptom records, with UUIDs and database constraints        | Persistence test stores and retrieves five unique timestamps after reopening the database               |
| Submit validated symptom entries                         | `POST /api/symptoms`; shared Zod validation and structured errors  | Valid submissions, blank descriptions, out-of-range severity, and invalid dates are tested              |
| Retrieve one patient's logs in ascending timestamp order | Indexed, parameterized query sorted by timestamp, then ID for ties | Integration test inserts five records out of order and checks the response order                        |
| Form and table interface                                 | Symptom dialog and chronological history table                     | Browser walkthrough checks saving, filtering, and newest entries at the bottom                          |
| Frontend submission failures                             | API client errors, retained drafts, and retry                      | Automated client tests cover network/server failures; browser check disconnects and restores the server |
| Average severity chart over the last 30 days             | Daily aggregation in the patient's local timezone                  | Aggregation tests cover multiple entries per day, missing days, date boundaries, and daylight saving    |

## Architecture

```mermaid
flowchart LR
    UI[React interface] --> API[Express API]
    API --> Validation[Shared validation]
    API --> Auth[Session and ownership checks]
    API --> Domain[Trend aggregation]
    API --> Repositories[Data repositories]
    Repositories --> DB[(SQLite)]
```

```text
src/
  auth/             Session state and route access guards
  pages/            Account forms, dashboard, profile and security
  components/       Navigation, symptom form, chart, history and care summary
  hooks/            Patient data loading, cancellation and refresh
  lib/              API client, formatting, navigation and CSV export
server/
  app.ts            Express app factory, request validation and error handling
  database.ts       Transactional SQLite schema migrations
  routes/           Account, session, profile and password endpoints
  security/         Password hashing, session cookies and request throttling
  repositories/     Account and symptom persistence
  domain/           Timezone-aware daily severity aggregation
  index.ts          Server startup, static serving and shutdown
shared/             Zod schemas and TypeScript contracts
scripts/            Fictional demo setup
tests/              API, account security, persistence, migration, trend and CSV tests
```

### Key decisions

**Shared contracts.** React and Express use the same TypeScript types and Zod request schemas. This keeps validation rules consistent while retaining validation at the server boundary.

**Separated HTTP and persistence layers.** Routes handle requests and responses; repositories own SQL; domain functions calculate trends. The Express app factory accepts repositories so integration tests can run with isolated databases and temporary ports.

**SQLite for local persistence.** The application needs durable relational records without requiring a separate database service. Parameterized queries and database constraints protect writes. An index on patient ID, timestamp, and record ID supports chronological retrieval. Schema upgrades run transactionally and preserve existing records.

**UTC storage, local interpretation.** Submitted timestamps are normalized to UTC. The API aggregates the last 30 calendar days in the requested IANA timezone, including today. A day's severity is the arithmetic mean of that day's entries. Missing days use `null`; the chart connects recorded days without assigning values to gaps.

**Explicit request states.** Pending submissions prevent repeated clicks. Requests time out after 15 seconds. Failed submissions preserve their drafts, successful saves update history immediately, and stale reads cannot overwrite a newer refresh.

## Data model and API

A symptom record contains:

| Field         | Type            | Rules                                                     |
| ------------- | --------------- | --------------------------------------------------------- |
| `id`          | UUID string     | Generated by the server                                   |
| `patientId`   | String          | Must match the signed-in patient                          |
| `symptom`     | Category        | Headache, Fatigue, Nausea, Body pain, Dizziness, or Other |
| `description` | String          | Required after trimming; maximum 1,000 characters         |
| `severity`    | Integer         | Between 1 and 10, inclusive                               |
| `timestamp`   | ISO 8601 string | Stored in UTC; valid date with a timezone offset          |

The API rejects future timestamps, with one minute of tolerance for minor clock differences. An omitted timestamp defaults to server time; an omitted category defaults to `Other`.

| Method | Endpoint                                                  | Purpose                                                 |
| ------ | --------------------------------------------------------- | ------------------------------------------------------- |
| POST   | `/api/auth/register`                                      | Create an account and session                           |
| POST   | `/api/auth/login`                                         | Verify credentials and issue a session                  |
| GET    | `/api/auth/session`                                       | Return the current public profile or `{ "user": null }` |
| POST   | `/api/auth/logout`                                        | Revoke the session and clear the cookie                 |
| PATCH  | `/api/auth/profile`                                       | Update the signed-in patient's details                  |
| POST   | `/api/auth/password`                                      | Change the password and revoke older sessions           |
| POST   | `/api/symptoms`                                           | Validate and save an entry; return `201`                |
| GET    | `/api/patients/:patientId/symptoms`                       | Retrieve the patient's complete chronological history   |
| GET    | `/api/patients/:patientId/trends?timeZone=Asia%2FKolkata` | Retrieve 30 daily averages and entry counts             |
| GET    | `/api/health`                                             | Check server health                                     |

Symptom and profile endpoints require a session cookie. Unauthenticated access returns `401`; attempts to access another patient's records return `403`. A patient without entries receives `{ "data": [] }`.

Example symptom submission for the signed-in demo patient:

```json
{
  "patientId": "patient-demo-ravi-001",
  "symptom": "Headache",
  "description": "Light pressure around my temples.",
  "severity": 3
}
```

Validation errors return `400` with a consistent response structure:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Please check the entry and try again.",
    "fields": {
      "description": "Tell us a little about your symptom."
    }
  }
}
```

Malformed JSON, oversized requests (`413`), missing endpoints (`404`), throttled requests (`429`), and unexpected server failures (`500`) also return structured errors.

## Security and scope

Passwords use asynchronously computed scrypt hashes with individual salts. Session cookies are HttpOnly and SameSite=Strict; only a hash of each random session token is stored in SQLite. Sessions expire after seven days. Signing out revokes the session, and changing a password requires the current password and invalidates older sessions.

Every symptom write and patient-data read checks account ownership. Account endpoints are throttled, browser mutations reject foreign origins, SQL is parameterized, and API responses use `Cache-Control: no-store`. Error responses do not expose internal paths or exception stacks. CSV exports quote multiline notes and neutralize spreadsheet formula prefixes.

This application is designed for local demonstration and assessment. It does not claim clinical production readiness or HIPAA compliance. A public healthcare deployment would additionally need secure hosting, operational access policies, auditing, backup/encryption policies, verified email, account recovery, and a privacy/security review. Email delivery, medical diagnosis, and automatic provider sharing are outside this version's scope.

## Testing

```sh
npm test
npm run build
npm run format:check
```

The automated suite contains **60 tests**. Tests use in-memory or temporary SQLite databases and never modify the workspace's patient records.

Coverage includes symptom validation, five-record chronological retrieval, persistence after reopening SQLite, daily trend calculations, timezone boundaries, account registration, password hashing, session expiry/revocation, patient isolation, profile changes, authentication throttling, schema upgrades, client failure messages, and CSV safety.

Browser verification covers registration, login/logout, separate patient histories, profile persistence, symptom submission, failed-submit recovery, search/filtering, direct links, Back navigation, CSV downloads, and desktop/mobile layouts.

## AI usage

AI assistance was used during development:

- **Google Gemma 4 (local LLM):** high-level architecture exploration and planning.
- **OpenAI LLM:** assistance with architecture, implementation, interface styling, tests, and documentation.
- **Antigravity IDE:** coding and editing workspace.

Verification included the automated test suite, TypeScript checks, production builds, and browser walkthroughs. Subsequent revisions addressed account ownership, profile persistence, submission failures, timezone calculations, schema migration safety, and CSV handling.
