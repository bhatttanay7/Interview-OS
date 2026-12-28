# InterviewOS

A JavaScript React + Vite, Tailwind CSS, Fastify, and PostgreSQL interview-management MVP. It uses a PFRN-style separation: **Presentation** (screens and routes), **Framework** (app state), **Repository** (database and API data access), and **Network** (HTTP/server entry points).

## What works in this version

- Account registration and sign-in, show/hide password, and Remember me (browser-local or session-only token storage). A signed-in user can register one company from the Me tab and become that company's administrator.
- Registration collects full name, mobile number, email, and password. Interview requests collect qualifications and a private certificate image for the selected company.
- Authenticated password changes that verify the current password and securely re-hash the new password.
- Account deletion with current-password confirmation, plus in-app alerts for successful sign-ins and failed attempts against registered accounts.
- Company owners can manage only their own interview requests, schedules, assessments, and Interview Library. Company administrators cannot request interviews at other companies.
- Candidates can have one active interview request per company and can request interviews from other companies at the same time. Candidates select a Live or Local preference; an administrator can propose the alternate type, which the candidate may accept (auto-approving the request) or decline. Rejection allows another request, while restriction permanently blocks that candidate from requesting that company.
- Company-scoped review and sequential scheduling of written, oral, and tech phases. Written interviews are Live; oral and tech interviews can be Local or Live, with Live oral interviews joining the administrator-provided Google Meet link. Each next stage unlocks only after the candidate passes the prior stage; scores of 60% or higher pass.
- Online question assignment from the library, candidate-facing timed assessment flow, one-time submissions, and automatic exact-choice MCQ scoring.
- Candidates can submit Tech interview code and an optional ZIP (10 MB maximum). Submissions are stored for company-owner review only; arbitrary candidate code is never executed.
- Oral and Tech interview outcomes are recorded as Passed or Failed. A passing Tech result enables a company owner to send an offer with salary, joining date, Live/Local details, or a Joining later document; candidates can accept or decline, and both sides receive notifications.
- The Interview Library separates written-question folders (including nested folders and MCQ, short, long, and code prompts) from reusable tech-interview tasks.
- Company-admin review of written/code answers with rubric/reference answers and manual point assignment; final scores include both auto-graded and reviewed answers.
- Company profiles and JPEG, PNG, or WebP media uploads are stored in PostgreSQL, displayed in a looping company-photo carousel, and manageable with individual or clear-all actions.
- Candidate/admin notifications cover requests, approvals, five-minute candidate reminders, missed-interview dismissal, interview start, score and pass/fail results, Tech submissions, offers and responses, next-stage scheduling, and 30-minute reminders for local interviews. Start alerts are persisted immediately, and a server-side scheduler checks due reminders every 15 seconds while the API is running.
- Paginated views are available for company directories, interview requests, notifications, company media, written-question folders and questions, tech tasks, question assignment, and written-answer review.
- Candidates can review completed, ongoing, and upcoming stages with scores; admins can review qualifications/certificates and enter local-stage scores.
- Responsive light Tailwind-only interface, confirmation dialogs and success/error toasts, and installable PWA shell with custom InterviewOS branding.
- PostgreSQL-backed dashboard and interview/library data; the client does not use mock business data.
- Registration prevents reuse of a mobile number after normalizing spaces and punctuation. Existing account records are preserved.

Free-response and code questions intentionally require human review. Running arbitrary candidate code safely needs a separate, isolated execution service and is not included. The overall scheduled-stage deadline and one-submission rule are checked by the API; per-question countdowns currently run in the browser and need server-side enforcement before high-stakes use. Reminder delivery requires the API process to be running. Do not use this MVP for consequential hiring decisions until security controls, assessment timing under real network conditions, and production operations are reviewed and tested.

## Requirements

- Node.js 20.19+ or 22.12+
- PostgreSQL and a database named `ims_db`

## Run locally

1. Copy `.env.example` to the workspace root as `.env`, replace its PostgreSQL password and JWT secret with local values, and keep `.env` private. The server and Vite both load this root file; Vite reads only `VITE_API_URL`.
2. Install dependencies from the project root:

   ```powershell
   npm.cmd install
   ```

3. Apply the schema to the database (the API also runs the idempotent migration automatically before `dev` or `start`):

   ```powershell
   npm.cmd run db:migrate
   ```

4. Start the API and Vite development server:

   ```powershell
   npm.cmd run dev
   ```

   Open `http://localhost:5173`. The API listens on port `3001`.

5. Create a regular account. To administer a company, open **Me** and register its profile; the account becomes its company administrator immediately.

In development, the client uses `http://localhost:3001/api/v1` by default. Set `VITE_API_URL` and `CLIENT_ORIGIN` only when the development client and API use different origins. In production, the client uses the same-origin `/api/v1` path. PostgreSQL must be listening on the host/port in `DATABASE_URL`, and its target database must already exist.

## Deploy to Render with Neon

The root [`render.yaml`](./render.yaml) describes one Render Node web service that serves both the Vite client and API on the same domain. Connect the GitHub repository to Render and create or sync the Blueprint. Open the service URL for the application and `/api/v1/health` to check API availability. In the service’s environment, set:

- `DATABASE_URL`: the Neon PostgreSQL connection string (use Neon’s pooled connection string for the app).
- `JWT_SECRET`: a unique random secret of at least 32 characters. Render generates one when creating the Blueprint.
- `PORT`: supplied by Render automatically; the API also supports `API_PORT` for local use.

The client uses the same-origin `/api/v1` path in production, so no separate client service, `VITE_API_URL`, or `CLIENT_ORIGIN` setting is required. The API runs the idempotent PostgreSQL schema migration before startup.

Render build and start commands:

```text
Build: npm ci && npm run build
Start: npm start
```

The `.gitignore` excludes `.env` and `.env.*` while allowing `.env.example`; never add production connection strings or secrets to GitHub.

## Next recommended milestones

1. Add isolated code-execution infrastructure for deterministic coding test cases; never execute candidate code in the API process.
2. Add audit history, account recovery, rescheduling/cancellation, and stronger session revocation.
3. Add deployment-specific notification delivery, backups, monitoring, and hardened production operations before real hiring use.
