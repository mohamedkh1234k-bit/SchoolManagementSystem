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
  Deactivated accounts are rejected with **403** (`ACCOUNT_INACTIVE`), and a
  deactivated account's existing token stops working immediately.
- There is no public sign-up: accounts are created only by an Admin
  (student-affairs staff) through the admin users endpoint; everyone else
  only logs in.
- The token is `base64(JSON { email, role, linkedId })`. Send it as
  `Authorization: Bearer <token>` on every protected route.
- Without a token you get `401 { isSuccess:false, error:{ code:"UNAUTHORIZED", ... } }`.

## Accounts & Student Affairs permissions

- `POST /api/auth/register` — Admin (any role) or Affairs (only
  Student/Teacher/Parent, and only with the matching `CanCreate*` flag).
  Body `{ name, email, password?, role, dob?, gender?, classId?, subjects?, childIds? }`.
  Without a password a temporary one is auto-generated and returned once as
  `tempPassword`. Creates the user **and** the linked student/teacher/parent
  profile (plus enrollment / parent links) in one call. Returns **201**.
  Duplicate email → 400. Creating an Admin or Affairs account is Admin-only.
- `GET /api/auth/users` — Admin sees all users (with `createdAt`); Affairs
  sees the same list without `createdAt`. Others → 403.
- `POST /api/auth/users/:id/activate` and `/deactivate` — Admin, or Affairs
  with `CanActivateDeactivate`. You cannot deactivate your own account.
- `POST /api/auth/users/:id/reset-password` — Admin, or Affairs with
  `CanResetPassword`. Returns a one-time `{ tempPassword }`.
- `DELETE /api/auth/users/:id` — Admin, or Affairs with `CanDeleteAccounts`.
- `GET /api/admin/affairs-permissions/:userId` and `PUT` same — Admin only.
  The flags object (all default as below) is stored per Affairs user.
- `POST /api/auth/change-password` `{ currentPassword, newPassword }` — any
  logged-in user, own account only; wrong current password → 400.
- `POST /api/auth/forgot-password` `{ email }` — **public**. Returns
  `{ resetToken }` when the email exists (demo behaviour — in production the
  token must be emailed, never returned); unknown emails get a generic
  message so account existence is not leaked.
- `POST /api/auth/reset-password` `{ token, newPassword }` — **public**.
  Tokens expire after 1 hour and are invalidated after use.

Affairs permission flags (defaults for `affairs@school.local`):

| Flag | Default |
|---|---|
| `CanCreateStudentAccount`, `CanCreateTeacherAccount`, `CanCreateParentAccount`, `CanResetPassword`, `CanActivateDeactivate` | `true` |
| `CanCreateAffairsAccount`, `CanAddGrades`, `CanEditStudents`, `CanDeleteStudents`, `CanDeleteAccounts` | `false` |

## Role-scoped reads

Every list GET is filtered server-side by the caller's role — the UI never
just hides rows:

- `GET /api/students` — Admin all; Affairs all but basic info only (no
  address/phone); Teacher only students in assigned classes; Student only
  self; Parent only linked children. Single-item GETs outside the scope
  return 404.
- `GET /api/parents` — Admin full; Affairs id/name/email/role/status only
  (no phone/address); Teacher 403; Student linked parents only; Parent own
  record only.
- `GET /api/teachers` — Admin full; Affairs basic (id, name, email,
  subjects, status — no phone/address); Teacher self only; Student/Parent
  only teachers of own/linked classes (name + subjects).
- `GET /api/classes` — Admin/Affairs full (Affairs read-only); Teacher
  assigned only; Student own class; Parent linked children's classes.
- `GET /api/enrollments` — Admin/Affairs all; Teacher assigned classes;
  Student own; Parent linked children.
- `GET /api/attendance` — Admin all; Teacher assigned classes; Student own;
  Parent linked children; Affairs 403.
- `GET /api/grades` — Admin all; Teacher assigned classes; Student own;
  Parent linked children; Affairs only with `CanAddGrades`, else 403.
- `GET /api/timetable` — Admin all; Teacher own entries; Student own class;
  Parent linked children's classes; Affairs 403.
- `GET /api/student-parents` — scoped the same way as enrollments.
- `GET /api/reports/attendance` and `/api/reports/grades` — Admin full;
  Teacher scoped to assigned classes; others 403.

Write enforcement: creating a grade requires `CanAddGrades` for Affairs;
editing/deleting students requires `CanEditStudents` / `CanDeleteStudents`;
deleting accounts requires `CanDeleteAccounts`.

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
