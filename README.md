# Sweety

Sweety is a personal blood glucose log. Patients can create an account, record one measurement in each of four daily slots, and review daily, month-to-date, and previous-month reports.

![Sweety dashboard with sample readings and monthly reports](screenshots/dashboard.png)

[Login screenshot](screenshots/login.png) · [Add reading screenshot](screenshots/add-reading.png) · [Mobile dashboard](screenshots/mobile.png) · [Doctor dashboard](screenshots/doctor.png)

## Docker Compose

For a local install with Docker Compose v2, run the following from the repository root.

```sh
docker compose up --build -d
docker compose exec app node scripts/seed.js
```

Open [http://localhost:3000](http://localhost:3000). Compose starts PostgreSQL and Redis, applies the schema, then starts Express and the reminder worker. The database and queue use named volumes. The web port is bound to loopback, and Compose uses development database credentials.

## Local setup

You’ll need Node.js 22.12 or newer, npm, and a running PostgreSQL server with the `createdb` client available. From the repository root, install dependencies and copy the environment template.

```sh
npm ci --prefix backend
npm ci --prefix frontend
cp .env.example .env
```

Create the application and test databases. These commands use the local `postgres` role. If you use another role, change both the commands and the connection URLs in `.env`. The role needs permission to create the databases, tables, and test schemas.

```sh
createdb -h localhost -U postgres sweety
createdb -h localhost -U postgres sweety_test
npm run --prefix backend db:setup
npm run --prefix backend db:seed
```

If you already have a Sweety database, rerun `db:setup` after upgrading. It adds the bonus tables and columns while preserving existing accounts and readings.

The URLs in `.env.example` use placeholder local credentials. Edit them to match your PostgreSQL setup. The optional seed adds synthetic readings to a new demo patient and assigns that patient to the demo doctor. It preserves existing accounts and avoids assigning an existing patient automatically. Use these credentials only in a local demo.

| Demo role | Email | Password |
| --- | --- | --- |
| Patient | `demo@example.com` | `SweetyDemo2026!` |
| Doctor | `doctor@example.com` | `SweetyDoctor2026!` |

Start the API and frontend in separate terminals from the repository root.

```sh
npm run --prefix backend dev
```

```sh
npm run --prefix frontend dev
```

Open [http://localhost:5173](http://localhost:5173). Vite proxies `/api` to the Express server on port 3000 by default.

To build and serve the frontend through Express, run the following commands, then open [http://localhost:3000](http://localhost:3000).

```sh
npm run --prefix frontend build
npm run --prefix backend start
```

## Bonus features

- **Pagination.** Call `GET /api/readings?page=1&limit=20` as a patient. Optional `date=YYYY-MM-DD` narrows the results to one day. Pages are sorted newest day first, then by slot. The response contains `readings`, `page`, `limit`, `total`, and `totalPages`. Supply either pagination parameter to enable this response, with defaults of page 1 and 20 readings. The maximum limit is 100. The existing date-only call returns the selected day's array as before.
- **Chart.** The dashboard plots individual readings from the start of the selected month through the report date. Each point shows its date, slot, and value.
- **Redis reports.** Set `REDIS_URL` to enable caching. A PostgreSQL trigger invalidates a patient's cached report versions in the same transaction as a reading change. Old Redis keys expire within five minutes. Reports fall back to PostgreSQL if Redis is unavailable.
- **Reminder worker.** Start Redis, configure `REDIS_URL`, then run `npm run --prefix backend reminders`. At 21:00 in the app timezone, BullMQ runs a job that logs one entry in `reminder_log` for each patient with fewer than four readings. Re-running a job for the same date preserves existing entries. Use `npm run --prefix backend reminders -- --enqueue` to queue today's job immediately. The worker prints the number of new entries.
- **Doctor accounts.** Doctors have a read-only dashboard and can select any patient on their assigned list. Public signup creates patient accounts.

To provision a doctor, set `DOCTOR_PASSWORD` in the command environment, then run:

```sh
npm run --prefix backend doctor -- create clinician@example.com "Dr. Patel"
npm run --prefix backend doctor -- assign clinician@example.com patient@example.com
npm run --prefix backend doctor -- unassign clinician@example.com patient@example.com
```

With Compose, run the same script using `docker compose exec app node scripts/doctor.js`. Pass the password through the container environment for the create command, for example with `docker compose exec -e DOCTOR_PASSWORD app node scripts/doctor.js create clinician@example.com "Dr. Patel"` after exporting the variable locally.

## Configuration

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Connection string for the Sweety database |
| `TEST_DATABASE_URL` | Connection string for a separate PostgreSQL test database |
| `PORT` | Express port and Vite proxy target. Defaults to `3000` |
| `APP_TIME_ZONE` | IANA timezone used by the API to compute today. Defaults to `UTC` |
| `REDIS_URL` | Optional for API caching, required by the reminder worker |
| `TEST_REDIS_URL` | Enables the cache integration test with PostgreSQL configured |
| `DOCTOR_PASSWORD` | Password passed to the doctor account provisioning script |
| `COOKIE_SECURE` | Set to `true` when the browser reaches the application over HTTPS. Defaults to `false` |

## Tests

```sh
npm test --prefix backend
npm test --prefix frontend
```

With `TEST_DATABASE_URL` configured, the suite runs HTTP integration tests against PostgreSQL. It creates a temporary schema and removes it when finished. Without that variable, the date tests run and the PostgreSQL suite is skipped.

The API tests cover authentication, ownership, reading validation, report boundaries, pagination, doctor assignments, and reminder deduplication. Set `TEST_REDIS_URL` to include Redis cache invalidation. The frontend tests use React Testing Library to check form submission, validation feedback, and delete confirmation.

## Project structure

- `backend/src/controllers` handles HTTP routes, authentication middleware, and responses.
- `backend/src/services` handles validation, session logic, and report calculations.
- `backend/src/repositories` owns parameterized PostgreSQL queries.
- `backend/schema.sql` defines the database constraints. The four allowed slot IDs and the unique user/date/slot constraint enforce the daily limit at the database level.
- `frontend/src/components` contains the React account screens, dashboard, report cards, slot list, and reading editor.

## Notes

- A reading stores a calendar date and slot. Morning (fasting), after breakfast, after lunch, and after dinner occupy slots 1 through 4. Every account uses the app timezone, and refreshing the dashboard updates the date shortcuts after midnight.
- Date ranges are inclusive. The monthly report covers the calendar month before the selected date, and month-to-date ends at the selected date. Dates start on 1 February AD 1 so there is a previous month in the supported calendar.
- With more time I’d add per-user timezones, password reset, and committed browser tests for the reading form.
