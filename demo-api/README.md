# Demo API — School Management System

Zero-dependency Node.js demo API. It implements the **same REST contract** as the
planned ASP.NET Core 10 backend, so the frontend works unchanged against either one.

## Run

```bash
node server.js
# or: npm start
```

Listens on **http://localhost:5000** (override with `PORT=5001 node server.js`).

## Data

- In-memory store, seeded on first run with the same data as `frontend/demo-data.js`.
- Persisted to `demo-api/data.json` on every change. Delete that file to reset the seed.

## Auth

- `POST /api/auth/login` with `{ "email", "password" }` returns
  `{ "token", "user": { "email", "role", "fullName", "linkedId" } }`.
- There is no public sign-up: accounts are created only by an Admin
  (student-affairs staff) through the admin users endpoint; everyone else
  only logs in.
- The token is `base64(JSON { email, role, linkedId })`. Send it as
  `Authorization: Bearer <token>` on every protected route.
- Without a token you get `401 { isSuccess:false, error:{ code:"UNAUTHORIZED", ... } }`.

## Business rules enforced server-side

- Only one Active academic year (activating a year moves the previous Active year to Completed).
- `endDate` must be after `startDate`; year name unique.
- Class capacity > 0; class name unique inside its grade + year.
- One active enrollment per student per academic year; enrollment class year must match; class capacity enforced.
- No duplicate teaching assignment (same teacher + class + subject, active).
- One attendance record per student enrollment per day; teacher can only record attendance for classes assigned to them.
- Grade score must be within `0 .. MaxScore`.
- Timetable entries must not overlap for the same teacher or the same class on the same day.
- Teacher phone number unique.

## Errors

All errors use the envelope `{ isSuccess:false, error:{ code, message } }` with the
matching HTTP status (400 validation / business rule, 401 auth, 403 forbidden, 404 not found).

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Admin | admin@school.local | Admin123! |
| Affairs | affairs@school.local | Affairs123! |
| Teacher | ahmed@school.local | Teacher123! |
| Student | student1@school.local | Student123! |
| Parent | parent1@school.local | Parent123! |

## Frontend

Open `../frontend/index.html` in a browser (or serve it with any static server).
The frontend auto-detects this API at `http://localhost:5000/api` and falls back to
built-in demo mode when it is not running.
