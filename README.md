# School Management System — Full Project

A real, working School Management System built with a Business Analyst / Product
Manager / Software Architect mindset — not just CRUD. It manages the whole school
in one place: academic years, stages and grades, subjects, students, parents,
teachers, classes, enrollments, teaching assignments, attendance, exams and
grades, timetable, announcements, fees & payments, absence notifications,
calculated student results, reports, backup/restore, and a different
dashboard per role.

## Users & roles

| Role | Can do |
|---|---|
| **Admin** | Full management: people, years, stages, subjects, classes, enrollments, assignments, timetable, announcements, reports |
| **Affairs** | See student data and add students, place them in classes (enrollments). Cannot see teachers, parents, classes setup, timetable, attendance, grades or reports. Cannot create accounts — only the Admin creates accounts. |
| **Teacher** | See assigned classes and students, take attendance, enter grades, see own timetable |
| **Student** | See own profile, class, subjects, grades, attendance and timetable |
| **Parent** | See only their own children: attendance, grades, results, fees, timetable, announcements, absence notifications |
| **Accountant** | Manage school fees and payments, chase overdue balances, fee/student reports. Cannot edit students or grades |

**Security rule:** the UI hides what a role cannot do, but the backend also checks
every request (role + ownership). A parent cannot change a student ID in the URL
and see another student's data.

## Run it — anyone, in 2 minutes (no install, no database)

You only need **Node.js** (any recent version). No .NET, no SQL Server, no npm
install — the demo API has zero dependencies.

**Windows — easiest:** double-click `start-demo.bat`. It starts the API and
opens the app in your browser. That's it.

**Mac / Linux:**
```bash
./start-demo.sh
# or manually:
# 1. Start the demo API (terminal 1)
cd demo-api && node server.js
# -> School Management demo API running at http://localhost:5000/api
# 2. Open the frontend (terminal 2, or just double-click frontend/index.html)
cd ../frontend && python3 -m http.server 8000
# -> open http://localhost:8000
```

Then click any demo account on the login screen. If the API is not running, the
app switches to **Demo Mode** automatically (badge in the top bar) and saves
data in your browser — every button still works. To reset the demo data, delete
`demo-api/data.json` and restart the API.

## Project structure

```
school-management-system/
├── README.md                  # this file
├── start-demo.bat             # Windows one-click: starts API + opens the app
├── start-demo.sh              # Mac/Linux one-click
├── frontend/                  # single-page app, no build step, no npm dependencies
│   ├── index.html             # login screen + app shell (sidebar / topbar)
│   ├── styles.css             # clean modern design
│   ├── app.js                 # pages, dashboards, modals, role gating
│   ├── api.js                 # ApiClient: live API with automatic demo fallback
│   └── demo-data.js           # in-browser demo store (same contract, localStorage)
├── demo-api/                  # runnable demo API (Node.js, zero dependencies)
│   ├── server.js              # REST API on port 5000, business rules enforced
│   ├── package.json           # no dependencies, "start": "node server.js"
│   ├── data.json              # created on first run (persisted store; delete to reset)
│   └── README.md
└── backend/                   # REAL backend: ASP.NET Core 10 Web API
    ├── School.sln
    └── src/
        ├── School.Domain/         # entities, enums, business rules
        ├── School.Application/    # services, DTOs, Result pattern, interfaces
        ├── School.Infrastructure/ # EF Core, DbContext, repositories, JWT, seed data
        └── School.API/            # controllers, auth, Swagger (port 5000)
```

The demo API implements the **same REST contract** as the real ASP.NET Core 10
backend, so the frontend works unchanged against either one — just set the API
base URL on the login screen.

## Run the real ASP.NET backend (optional, for developers)

Requires [.NET 10 SDK](https://dotnet.microsoft.com/download) and SQL Server
(LocalDB on Windows, or SQL Server Express / Docker elsewhere). Full steps in
`backend/README.md`. Short version:

```bash
cd backend
# edit src/School.API/appsettings.json -> ConnectionStrings:DefaultConnection
dotnet restore
dotnet run --project src/School.API
# -> API on http://localhost:5000, Swagger at /swagger
```

Then open the frontend — it talks to the API at `http://localhost:5000/api` by default.

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Admin | admin@school.local | Admin123! |
| Affairs | affairs@school.local | Affairs123! |
| Accountant | accountant@school.local | Account123! |
| Teacher | ahmed@school.local | Teacher123! |
| Student | student1@school.local | Student123! |
| Parent | parent1@school.local | Parent123! |

## Seed data

- **Academic years:** 2025-2026 (Active), 2026-2027 (Planned)
- **Stages:** Primary (Grade 1-6), Preparatory (Grade 7-9), Secondary (Grade 10-12)
- **Subjects:** Mathematics, English, Arabic, Science, History (assigned to grades per year)
- **Classes:** 1A, 1B, 2A — **Teachers:** Ahmed Hassan (Math), Sara Ali (English), Omar Khaled (Science)
- **Students:** 12 (6 in 1A, 3 in 1B, 3 in 2A) — **Parents:** 2, each linked to 2 children
- **Attendance:** this week (Mon-Thu) for every student — **Assessments:** Math Quiz 1 (max 20), English Test 1 (max 30) with grades
- **Timetable:** Mon-Thu lessons — **Announcements:** 3
- **Fees:** every student has a “Tuition 2025-2026” fee (Grade 1: 12,000 EGP, Grade 2: 13,000 EGP) with a mix of Paid / Partial / Unpaid / Overdue balances and seeded payments
- **Notifications:** fee/grade reminders seeded; marking a student Absent automatically notifies linked parents who opted in

## Business rules enforced by the API

- Only one Active academic year (activating a year moves the previous one to Completed)
- End date must be after start date; year name unique; linked years cannot change dates
- Class capacity > 0, unique name per grade + year, capacity cannot drop below enrolled students
- One active enrollment per student per academic year; enrollment year must match the class year; capacity enforced
- No duplicate active teaching assignment (teacher + class + subject); subject must be assigned to the class's grade and year
- One attendance record per student per day; teachers only for their own classes
- Grade score must be within `0 .. MaxScore`; teachers only for their own classes/subjects
- Timetable: no teacher overlap and no class overlap on the same day; lesson must match a valid teaching assignment
- Teacher phone number unique
- Fee status is derived from payments (Paid / Partial / Unpaid / Overdue); a payment must be > 0 and can never exceed the remaining balance
- Marking a student Absent creates a notification for each linked parent with notifications enabled (de-duplicated per day)
- Results: per-subject average percentage + weighted overall percentage, letter grade A ≥ 90%, B ≥ 80%, C ≥ 70%, D ≥ 60%, F < 60%

All errors use the envelope `{ isSuccess:false, error:{ code, message } }`.

## API endpoints

Base: `http://localhost:5000/api` — auth: `Authorization: Bearer <token>` from `POST /api/auth/login`.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/login` | Log in, returns `{ token, user }` |
| POST | `/auth/register-admin-only` | Admin only: create any account linked to an existing person record (no public sign-up) |
| GET | `/auth/me` | Current user |
| GET/POST/PUT/DELETE | `/academic-years`, `/stages`, `/grade-levels`, `/subjects`, `/grade-subjects`, `/students`, `/parents`, `/teachers`, `/classes`, `/assignments`, `/timetable`, `/announcements` | Full CRUD |
| GET/POST | `/student-parents` | Link parent ↔ student |
| GET/POST | `/enrollments` | Enroll a student |
| POST | `/enrollments/{id}/transfer` | Move a student to another class (keeps history) |
| GET/POST/PUT | `/attendance` | Record / update attendance |
| GET/POST | `/assessments`, `/grades` | Create assessments, enter grades |
| GET | `/dashboards/admin`, `/dashboards/teacher`, `/dashboards/student`, `/dashboards/parent`, `/dashboards/affairs`, `/dashboards/accountant` | Role dashboards |
| GET/POST/PUT/DELETE | `/fees` | School fees with derived paid/remaining/status (Admin/Accountant manage; Parent/Student read own) |
| GET/POST | `/payments` | Record payments (validated against remaining balance) |
| GET | `/notifications`, PUT `/notifications/{id}/read`, POST `/notifications/read-all` | Notifications inbox (absence alerts, fee/grade messages) |
| GET | `/reports/attendance`, `/reports/grades` | Attendance % per class, average grade per subject |
| GET | `/reports/fees`, `/reports/students` | Fees due vs collected vs outstanding + overdue list; students per class/stage |
| GET | `/reports/results?studentId=ID` | Calculated student results: subject percentages, overall %, letter grade |
| GET | `/health` | Health check (no auth) |

## Running the real ASP.NET backend

The frontend's API base URL is a code constant (`DEFAULT_API_BASE` in
`frontend/api.js`, default `http://localhost:5000/api`); override it by
opening the page with `?api=http://localhost:5000/api`.
Point it at the ASP.NET Core 10 API once it exists — same contract, same
envelope, same endpoints — and the frontend works without any change. The
planned backend layout is:

```
School.API            Controllers · Middleware · Authentication · Configuration
School.Application    Services · DTOs · Result Pattern · Errors · Interfaces · Validation
School.Domain         Entities · Enums · Business Rules
School.Infrastructure EF Core · DbContext · Repositories · UnitOfWork · Identity · SQL Server
```

## Backup & restore

Admin → **Settings → Backup & restore**: **Export backup** downloads a JSON
file with all school data. **Import backup** restores it in demo mode (with a
confirmation); in live mode the export is assembled from the API and the
database itself is restored by the server admin.

## Reset demo data

- **Demo API:** stop the server and delete `demo-api/data.json`, then start it again.
- **Browser demo mode:** in the browser console run `localStorage.removeItem('sms_demo_v1')` and reload.
