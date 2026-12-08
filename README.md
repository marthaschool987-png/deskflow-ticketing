# Deskflow — User & Admin Ticketing System

Deskflow is a school IT help desk. Staff or students register, submit support tickets, and track replies. An administrator signs into a separate portal to review the queue, set priorities, update progress, and record resolutions. Users see only their own tickets; administrators see all tickets.

## Project goal

Build a ticketing system with a user end for submitting requests and an admin end for handling them. This scope was clarified by the student during development. Confirm that this wording matches the instructor-approved proposal before submission; instructor approval is not recorded in this repository.

## Setup

Requires **Node.js 24 or newer** (the server uses built-in `node:sqlite`) and npm.

1. Clone your repository and open a terminal in its folder.
2. Run `npm install`.
3. Run `npm run db:seed`. This creates `data/helpdesk.sqlite`, creates the schema, and adds demo accounts and tickets on first initialization. Re-running preserves existing work and never recreates deleted demo tickets.
4. Run `npm run dev` to start both Express on port 3001 and Vite on port 5173.
5. Open **http://127.0.0.1:5173**. Use the URL printed by Vite if 5173 is occupied.

On Windows PowerShell, if script execution is disabled, use `npm.cmd` instead of `npm` for each command. You do not need to change your execution policy.

Alternatively, use two terminals: `npm run server` and `npm run client`.

No environment variables are required for local development. `.env.example` documents optional values. To load a `.env` file explicitly, copy the example to `.env` and start the API with `node --env-file=.env server/index.js` (run `npm run client` separately). The dev command does not automatically load `.env`. Keep port 3001 for the supplied Vite proxy, or update `vite.config.js` to match.

### Demo accounts

| Portal | Email | Password |
| --- | --- | --- |
| User | user@deskflow.test | UserPass123! |
| Admin | admin@deskflow.test | AdminPass123! |

These are public, local-demo credentials, not real secrets. New registrations always receive the `user` role. The seed script provisions the administrator. There is deliberately no public admin-registration form.

### Production build and checks

```sh
npm test
npm run build
npm start
```

After building, Express serves the compiled frontend at **http://127.0.0.1:3001**. The database is the same one used in development. To verify persistence, create a ticket, stop the server, restart it, sign in again, and check the ticket.

This is a local coursework application. Sessions are held in Express's memory store, so a server restart signs everyone out but preserves accounts and tickets. A public production deployment needs HTTPS, a persistent session store, deployment-level abuse protection, removal of demo accounts, and a strong `SESSION_SECRET`. Production mode requires a secret and secure cookies. The server binds to loopback by default. No hosted deployment is included: static hosting alone cannot run this Express/SQLite server.

Sign-in and registration share a limit of 20 attempts per IP address per 15 minutes. A blocked request returns HTTP 429 with a retry time. This limit is in memory and resets when the server restarts; use a shared rate-limit store before a multi-server deployment.

## Main workflow

1. Select **User portal** and sign in or create an account.
2. Select **New ticket**, enter a subject, category, priority, and description, then submit.
3. Open a ticket to see its current status and support notes. Users can edit or delete their own tickets while they are Open.
4. Sign out. Select **Admin portal** and use the admin account.
5. Open the request, change its status to **In progress**, add a support update, and save.
6. Once fixed, choose **Resolved** and enter a resolution note. The server requires a note.
7. Sign back in as the requester to see the resolution. Admins can edit, reopen, or delete any ticket.

Use search, status tabs, category, and priority filters together to narrow the queue. Search accepts displayed IDs such as `TKT-0001` as well as ticket text. Sort by recent activity, highest priority, oldest, or newest; highest-priority ties put older requests first. **Clear filters** restores the full queue. Refresh fetches current data; there is no live push update.

### Ticket conversations

Open an existing ticket to read its conversation and send a reply. Both the requester and support administrators can exchange messages, including after resolution. Each message retains its author and timestamp instead of replacing the previous update. Use **Refresh conversation** to fetch new replies. Messages persist across restarts, are restricted to the ticket's requester and admins, and are removed when their ticket is deleted. Support / resolution notes remain a separate summary of the current outcome.

The `ticket_messages` table links to both `tickets` and `users`. `GET` and `POST /api/tickets/:id/messages` share the same ownership checks as ticket details. Existing databases get the new table automatically at server startup.

Ticket edits include a `version` number. If another user or admin has edited the ticket since you opened it, the server returns HTTP 409 instead of overwriting their work. Your form stays open so you can copy your edits before closing it and refreshing the queue. Existing databases receive the version column automatically. Sending a conversation reply does not invalidate an open ticket edit.

Closing a ticket dialog or pressing Escape asks before discarding unsaved edits or a reply draft. Reloading a page with unsaved work uses the browser's leave-page warning. Saving a ticket requires sending or clearing any draft reply first. Save, delete, and reply actions cannot run simultaneously in one dialog.

Connection failures show an actionable message and requests time out after 15 seconds. Failed writes are not automatically retried because the server might already have saved them. If saving succeeds but reloading the queue fails, the app reports both outcomes. A startup connection failure offers a retry button instead of presenting a misleading sign-in screen.

## Architecture and database

- `src/main.js`: plain JavaScript UI, forms, and `fetch` calls; built by Vite.
- `src/style.css`: responsive user and admin interfaces.
- `server/app.js`: Express API, sessions, role and ownership checks, validation.
- `server/db.js`: SQLite connection and salted scrypt password hashes.
- `server/schema.sql`: `users` and `tickets`, linked through `tickets.user_id`.
- `server/seed.js`: repeatable initialization with demonstration records.
- `tests/api.test.js`: integration checks against an isolated temporary SQLite file.

The ticket-list query uses a JOIN to display requester names from `users`. SQL user inputs use `?` placeholders. The browser never accesses SQLite directly. Password hashes never appear in API responses, and ticket text is escaped before it enters the HTML.

### Trace one action through the stack

The New ticket form's `onsubmit` handler in `ticketDialog()` gathers `FormData` and calls `api('/tickets', 'POST', ...)`. `api()` sends JSON with `fetch`. Vite proxies `/api` to Express during development. In `server/app.js`, `POST /api/tickets` runs authentication and validates the fields. It executes `INSERT INTO tickets (user_id,title,description,category,priority) VALUES (?,?,?,?,?)` using the logged-in user's ID. SQLite saves the row to disk. Express returns the new ticket as JSON with status 201. The frontend closes the dialog, fetches the updated ticket list, renders it, and shows a success message.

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

## AI Disclosure Statement

I used OpenAI Codex for project ideas, boilerplate, application code, styling, documentation, and automated tests.

**Changes prompted by the student:** The student clarified that the assignment should be a ticketing system, then specified a user end for submitting tickets and an admin end for handling them. That clarification shaped separate portal interfaces and server-enforced permissions rather than a single shared ticket list.

**Verification:** The generated integration test checks creation, edits, admin resolution, unauthorized access, invalid inputs, deletion, and persistence after closing and reopening the database/server. Build and test results should be reviewed alongside the student's own manual checks. The student must personally test and understand the code before submission and add any further changes and observations here. Do not claim checks or edits you did not perform.

During automated verification, the API integration test passed. The first build exposed a top-level `await` incompatibility with Vite's default browser target; the AI changed startup to an async function. Windows also blocked the native Rollup package, so the project uses the official WebAssembly version through an npm override.

## Submission checklist

### Automated checks

GitHub Actions runs database setup, the regression test suite, and the Vite build on Linux and Windows for every push to `main` and every pull request. Check the repository's **Actions** tab for the latest result. Locally, run `npm test` and `npm run build` before committing changes.

The tests cover ticket CRUD, role and ownership rules, persistent conversations, revision conflicts, legacy database migration, repeatable seeding, authentication throttling, queue filtering/sorting, and connection failures. Browser checks complement these tests: verify login in each portal, sending and refreshing a reply, sorting/filtering, and canceling an unsaved-draft warning.

### Remaining submission steps

- Confirm instructor approval of the proposal.
- Review the code and run both portals yourself.
- Publish to your public GitHub repository and check its link while signed out.
- Include a minimum of 10 genuine, descriptive commits reflecting work over time. No backdated or fabricated term history is supplied by this project.
- Record your own 5–8 minute demonstration and reflection using `VIDEO_OUTLINE.md`.
- Check that your video link opens without your account.
- Submit the repository and video links. A video and public repository are not automatically created by the local application.

The related users table and user registration/login address two optional extra-credit features. No third-party public API feature is claimed.
