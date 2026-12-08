# Deskflow — User & Admin Ticketing System

Deskflow is a school IT help desk. Users register, submit support tickets, and track replies; an administrator uses a separate portal to set priorities, update progress, and record resolutions. Users see only their own tickets; admins see all. Confirm this scope matches the instructor-approved proposal before submission.

## Setup

Requires **Node.js 24+** (uses built-in `node:sqlite`) and npm.

1. `npm install`
2. `npm run db:seed` — creates `data/helpdesk.sqlite` with demo accounts and tickets. Re-running preserves existing work.
3. `npm run dev` — starts Express on port 3001 and Vite on port 5173.
4. Open **http://127.0.0.1:5173** (or the URL Vite prints).

On Windows PowerShell, use `npm.cmd` if script execution is disabled. No environment variables are needed locally; `.env.example` documents optional values (load with `node --env-file=.env server/index.js` — the dev command does not load `.env`). Keep port 3001 for the Vite proxy, or update `vite.config.js`.

### Demo accounts

| Portal | Email | Password |
| --- | --- | --- |
| User | user@deskflow.test | UserPass123! |
| Admin | admin@deskflow.test | AdminPass123! |

These are public local-demo credentials. New registrations always get the `user` role; there is deliberately no admin-registration form.

### Production build and checks

```sh
npm test
npm run build
npm start
```

After building, Express serves the frontend at **http://127.0.0.1:3001**. Sessions are in-memory, so a restart signs everyone out but keeps all data. Sign-in/registration are rate-limited to 20 attempts per IP per 15 minutes (HTTP 429 when exceeded). This is local coursework software; a real deployment would need HTTPS, a persistent session store, removal of demo accounts, and a strong `SESSION_SECRET`.

## Main workflow

1. In the **User portal**, sign in or register, then create a ticket with a subject, category, priority, and description.
2. Users can view, edit, or delete their own tickets while Open, and exchange conversation messages with support (including after resolution).
3. In the **Admin portal**, open a request, set it to **In progress**, add support notes, and later mark it **Resolved** with a required resolution note. Admins can edit, reopen, or delete any ticket.
4. Search (including IDs like `TKT-0001`), status tabs, category/priority filters, and sorting narrow the queue; **Clear filters** restores it.

Ticket edits carry a `version` number: concurrent edits return HTTP 409 instead of overwriting, and your form stays open to copy your changes. Dialogs warn before discarding unsaved edits or reply drafts. Requests time out after 15 seconds with actionable error messages; failed writes are not auto-retried.

## Architecture and database

- `src/main.js`: plain JavaScript UI and `fetch` calls; built by Vite.
- `src/style.css`: responsive user and admin interfaces.
- `server/app.js`: Express API, sessions, role/ownership checks, validation.
- `server/db.js`: SQLite connection and salted scrypt password hashes.
- `server/schema.sql`: `users`, `tickets`, and `ticket_messages` tables.
- `server/seed.js`: repeatable initialization with demo records.
- `tests/api.test.js`: integration tests against an isolated temporary SQLite file.

All SQL uses `?` placeholders, password hashes never appear in responses, and ticket text is escaped before rendering. Existing databases are migrated automatically at startup (messages table, version column).

**Example flow:** the New ticket form posts JSON via `fetch`; Vite proxies `/api` to Express; `POST /api/tickets` authenticates, validates, and runs a parameterized `INSERT`; the server returns the ticket with status 201 and the frontend refreshes the list.

### API routes

| Method | Route | Purpose |
| --- | --- | --- |
| POST | /api/register | Create user account and session |
| POST | /api/login | Sign in |
| POST | /api/logout | End session |
| GET | /api/me | Current account |
| GET | /api/tickets | Own tickets, or all for admin |
| GET | /api/tickets/:id | Authorized ticket detail |
| POST | /api/tickets | Create ticket |
| PUT | /api/tickets/:id | Edit ticket; admin manages status and notes |
| DELETE | /api/tickets/:id | Delete authorized ticket |
| GET/POST | /api/tickets/:id/messages | Ticket conversation (same ownership checks) |

## AI Disclosure Statement

I used OpenAI Codex for project ideas, boilerplate, application code, styling, documentation, and automated tests.

## Submission checklist

GitHub Actions runs seeding, tests, and the build on Linux and Windows for every push to `main` and every PR. Locally, run `npm test` and `npm run build` before committing. Also verify in the browser: login in each portal, sending/refreshing a reply, sorting/filtering, and the unsaved-draft warning.

- Confirm instructor approval of the proposal.
- Review the code and run both portals yourself.
- Publish to a public GitHub repository and check the link while signed out.
- Include at least 10 genuine, descriptive commits over time (no backdated history).
- Record your own 5–8 minute demo and reflection using `VIDEO_OUTLINE.md`; check the video link while signed out.
- Submit the repository and video links.

The users table and registration/login address two optional extra-credit features. No third-party public API feature is claimed.

##Video

https://canva.link/n1wgoj03ewrtl6j
