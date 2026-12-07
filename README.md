# Sweety

Sweety is a personal blood glucose log. Patients can create an account, record one measurement in each of four daily slots, and review daily, month-to-date, and previous-month reports.

![Sweety dashboard with sample readings and monthly reports](screenshots/dashboard.png)

[Login screenshot](screenshots/login.png) · [Add reading screenshot](screenshots/add-reading.png) · [Mobile dashboard](screenshots/mobile.png)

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

The URLs in `.env.example` use placeholder local credentials. Edit them to match your PostgreSQL setup. The optional seed adds synthetic readings to a new demo account and preserves any existing account with that email.

| Demo login | Value |
| --- | --- |
| Email | `demo@example.com` |
| Password | `SweetyDemo2026!` |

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

## Configuration

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Connection string for the Sweety database |
| `TEST_DATABASE_URL` | Connection string for a separate PostgreSQL test database |
| `PORT` | Express port and Vite proxy target. Defaults to `3000` |
| `APP_TIME_ZONE` | IANA timezone used by the API to compute today. Defaults to `UTC` |
| `COOKIE_SECURE` | Set to `true` when the browser reaches the application over HTTPS. Defaults to `false` |

## Tests

```sh
npm test --prefix backend
```

With `TEST_DATABASE_URL` configured, the suite runs HTTP integration tests against PostgreSQL. It creates a temporary schema and removes it when finished. Without that variable, the date tests run and the PostgreSQL suite is skipped.

The tests cover bcrypt hashing, login and logout, user isolation, validation, concurrent duplicate submissions, editing and deleting, and report boundaries and averages.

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
