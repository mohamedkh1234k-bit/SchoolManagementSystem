# School Management System — Backend

ASP.NET Core 10 Web API + Entity Framework Core 10 + SQL Server, built with a
clean-architecture split (Domain / Application / Infrastructure / API) and a
`Result<T>` pattern: services return business failures as data, they never
throw for business-rule violations.

## Architecture

```
School.sln
src/
  School.Domain/          Entities, enums, business concepts. No dependencies.
  School.Application/     DTOs, Result/Error/PagedResult, repository + unit-of-work
                          interfaces, ICurrentUserService, service interfaces and
                          implementations (all business rules live here).
  School.Infrastructure/  AppDbContext (Fluent API), GenericRepository,
                          UnitOfWork, JwtTokenService, PasswordHasher,
                          CurrentUserService, DbSeeder.
  School.API/             Controllers, Program.cs, appsettings, global
                          exception middleware, Swagger.
```

Dependency direction: `API -> Infrastructure -> Application -> Domain`.
The API never touches the DbContext directly; controllers only call services.

## Prerequisites

- [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0)
- SQL Server — SQL Server Express, Developer edition, or `(localdb)\mssqllocaldb`
  (the default connection string uses LocalDB). SQL Server on Linux/Docker works too.
- No paid services are needed.

## Setup

```bash
cd backend
# 1. Point the API at your SQL Server (appsettings.json or
#    appsettings.Development.json -> ConnectionStrings:DefaultConnection).
#    The default is LocalDB:
#    Server=(localdb)\MSSQLLocalDB;Database=SchoolManagement;Trusted_Connection=True;TrustServerCertificate=True
#
# 2. Change the JWT secret in appsettings.json -> Jwt:Key
#    (at least 32 random characters) before any real deployment.

# 3. Restore + run (first run creates the database and seeds demo data):
dotnet restore
dotnet run --project src/School.API
```

The API listens on `http://localhost:5000` (see `src/School.API/Properties/launchSettings.json`
if you want to change ports) and Swagger UI is at `http://localhost:5000/swagger`.

> Database: the app calls `EnsureCreatedAsync()` + `DbSeeder` on startup, so
> the first run creates all tables and seeds demo data automatically — no
> `dotnet ef database update` needed to start. If you later add EF Core
> migrations (`dotnet ef migrations add ...`), switch that startup code to
> `MigrateAsync()` instead.
>
> **Upgrading an existing database:** `EnsureCreatedAsync()` never alters
> existing tables. This version adds new tables (`Fees`, `Payments`,
> `Notifications`) and the `Accountant` role, so if you already have a
> `SchoolManagement` database from an older version, delete it once from
> `(localdb)\MSSQLLocalDB` (in Visual Studio: SQL Server Object Explorer →
> Databases → right-click `SchoolManagement` → Delete), then run the API
> again — it recreates the database from the current model and reseeds it,
> including tuition fees/payments and the accountant account.

## Seed accounts (created on first run)

| Email | Password | Role | Linked to |
|---|---|---|---|
| `admin@school.local` | `Admin123!` | Admin | — |
| `affairs@school.local` | `Affairs123!` | Affairs | — |
| `ahmed@school.local` | `Teacher123!` | Teacher | Ahmed Hassan (Mathematics) |
| `student1@school.local` | `Student123!` | Student | Youssef Mohamed (class 1A) |
| `parent1@school.local` | `Parent123!` | Parent | Mohamed Ali (father of Youssef + Mariam) |
| `accountant@school.local` | `Account123!` | Accountant | — (fees, payments and reports only) |

Login: `POST /api/auth/login` with `{ "email", "password" }` → `{ token, role, fullName, ... }`.
Send the token as `Authorization: Bearer <token>` on every other call.

Seeded demo data: academic years 2025-2026 (Active) + 2026-2027 (Planned);
stages Primary / Preparatory / Secondary; Grades 1-12; subjects Mathematics,
English, Arabic, Science, History; GradeSubjects for Grades 1-3 in 2025-2026;
classes 1A, 1B, 2A; teachers Ahmed Hassan (Math), Sara Ali (English),
Omar Khaled (Science); 12 students across 1A/1B/2A; 2 parents linked to
students; teaching assignments; one school week of attendance; 2 assessments
(Math Quiz 1, English Quiz 1) with grades for class 1A; a Mon-Thu timetable;
2 announcements; tuition fees for every enrolled student
(Grade 1: 12000, Grade 2: 13000, "Tuition 2025-2026") with a Paid / Partial /
Unpaid / Overdue mix and matching payments; one seeded absence notification.

## Response shape

Every endpoint returns the same JSON envelope:

```json
{ "isSuccess": true, "data": { "..." }, "error": null }
```

Failures: `HTTP 400/401/403/404/409` with

```json
{ "isSuccess": false, "data": null, "error": { "code": "Conflict", "message": "Class '1A' is full (capacity 30)." } }
```

## Business rules enforced in the services

- **AcademicYear**: one Active year only (activating a year completes the
  previous one); `EndDate > StartDate`; unique name; dates cannot change once
  classes/enrollments exist; Cancelled years reject enrollments; Completed
  years are closed to new academic operations.
- **Stages/Grades**: grade name unique inside its stage; a disabled stage
  blocks new grades, subjects and classes under it.
- **GradeSubject**: unique (Subject, GradeLevel, AcademicYear) triple.
- **TeachingAssignment**: only for a GradeSubject allocated to the class's
  grade + year; no duplicate active assignment for the same
  teacher + class + subject; history is kept when an assignment ends.
- **Student**: required name / birth date / gender; one active enrollment per
  academic year; deactivation never deletes history.
- **Teacher**: phone number unique; deactivating ends active assignments
  (`EndDate = today`) but keeps history.
- **Class**: `Capacity > 0`; name unique inside grade + year; cannot enroll
  beyond capacity; cannot create a class in a Cancelled/Completed year.
- **Enrollment**: class year must equal enrollment year; transfer keeps
  history (old row → `Transferred`, new row → `Active`).
- **Attendance**: student must be actively enrolled in the class; one record
  per student per day; a teacher records only for their assigned classes.
- **Grades**: `0 <= Score <= MaxScore`; a teacher grades only subjects +
  classes assigned to them; one grade per student per assessment.
- **Timetable**: `StartTime < EndTime`; must link to an active teaching
  assignment; no teacher overlap and no class overlap on the same day.
- **Fees & payments**: fee `Amount > 0`; a payment cannot exceed the fee's
  remaining balance; status is derived (`Paid` / `Partial` / `Unpaid` /
  `Overdue` when the due date passed with money remaining); deleting a fee
  that has payments only deactivates it, so payment history is never lost.
  Admin and Accountant manage fees/payments; a Parent reads only their
  children's fees and a Student only their own; Teacher and Student Affairs
  have no finance access. The Accountant role is limited to fees, payments,
  reports and its dashboard — it cannot edit students or grades.
- **Absence notifications**: saving attendance as `Absent` (single or bulk)
  creates a notification for every linked parent with
  `CanReceiveNotifications = true`, in the same transaction.
- **Results**: `GET /reports/results?studentId=` calculates the average
  percentage per subject (`Score / MaxScore`), the overall percentage and the
  letter grade (`A >= 90`, `B >= 80`, `C >= 70`, `D >= 60`, otherwise `F`).
- **Ownership (backend-enforced, not just hidden buttons)**: a Parent sees
  only linked children, a Student sees only their own record, a Teacher sees
  only assigned classes — enforced in the services via `ICurrentUserService`
  (JWT claims), so changing an id in the URL cannot leak another student's data.

## Endpoints

Base URL: `http://localhost:5000/api` — all endpoints except login and public self-registration require a JWT.

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/login` · `POST /auth/register-admin-only` (Admin only — no public sign-up) · `GET /auth/users` (Admin) |
| Academic years | `GET /academicyears` · `GET /academicyears/{id}` · `POST /academicyears` (Admin) · `PUT /academicyears/{id}` (Admin) · `POST /academicyears/{id}/activate` (Admin) · `DELETE /academicyears/{id}` (Admin) |
| Stages | `GET /stages` · `GET /stages/{id}` · `POST /stages` · `PUT /stages/{id}` · `POST /stages/{id}/set-active?isActive=` (Admin) |
| Grade levels | `GET /gradelevels?stageId=` · `GET /gradelevels/{id}` · `POST /gradelevels` · `PUT /gradelevels/{id}` · `POST /gradelevels/{id}/set-active?isActive=` (Admin) |
| Subjects | `GET /subjects` · `GET /subjects/{id}` · `POST /subjects` · `PUT /subjects/{id}` · `POST /subjects/{id}/set-active?isActive=` (Admin) |
| Grade subjects | `GET /gradesubjects?gradeLevelId=&academicYearId=` · `GET /gradesubjects/{id}` · `POST /gradesubjects` (Admin) · `DELETE /gradesubjects/{id}` (Admin) |
| Students | `GET /students?page=&pageSize=` (Admin, Teacher) · `GET /students/all` · `GET /students/{id}` · `POST /students` · `PUT /students/{id}` · `POST /students/{id}/set-active?isActive=` (Admin) |
| Parents | `GET /parents` (Admin) · `GET /parents/{id}` · `GET /parents/{id}/children` · `POST /parents` · `PUT /parents/{id}` · `POST /parents/link` · `DELETE /parents/unlink?studentId=&parentId=` (Admin) |
| Teachers | `GET /teachers` · `GET /teachers/{id}` · `POST /teachers` · `PUT /teachers/{id}` · `POST /teachers/{id}/deactivate` (Admin) |
| Classes | `GET /classes?academicYearId=` · `GET /classes/{id}` · `GET /classes/{id}/students` · `POST /classes` · `PUT /classes/{id}` · `POST /classes/{id}/set-active?isActive=` (Admin) |
| Enrollments | `GET /enrollments?classId=&studentId=` (Admin, Teacher) · `GET /enrollments/{id}` · `POST /enrollments` · `POST /enrollments/{id}/transfer` · `POST /enrollments/{id}/withdraw` (Admin) |
| Assignments | `GET /assignments?teacherId=&classId=` · `GET /assignments/{id}` · `POST /assignments` · `POST /assignments/{id}/end` (Admin) |
| Attendance | `GET /attendance/class/{classId}?date=` · `GET /attendance/student/{studentId}` · `POST /attendance` · `POST /attendance/bulk` (Admin, Teacher) |
| Assessments | `GET /assessments?classId=` · `GET /assessments/{id}` · `POST /assessments` (Admin, Teacher) · `DELETE /assessments/{id}` (Admin) |
| Grades | `GET /grades/assessment/{assessmentId}` · `GET /grades/student/{studentId}` · `POST /grades` · `PUT /grades/{id}` (Admin, Teacher) |
| Timetable | `GET /timetable/class/{classId}` · `GET /timetable/teacher/{teacherId}` · `POST /timetable` · `DELETE /timetable/{id}` (Admin) |
| Announcements | `GET /announcements?audience=` · `POST /announcements` · `DELETE /announcements/{id}` (Admin) |
| Fees | `GET /fees?studentId=&academicYearId=` · `GET /fees/{id}` (Admin, Accountant, Parent own children, Student own) · `POST /fees` · `PUT /fees/{id}` · `DELETE /fees/{id}` (Admin, Accountant; delete with payments deactivates) |
| Payments | `GET /payments?feeId=&studentId=` (Admin, Accountant, Parent own children, Student own) · `POST /payments` (Admin, Accountant) |
| Notifications | `GET /notifications?unreadOnly=` · `PUT /notifications/{id}/read` · `POST /notifications/read-all` (Admin all, Parent own, Student own) |
| Reports | `GET /reports/attendance` · `GET /reports/grades` (Admin, Teacher scoped, Accountant) · `GET /reports/students` (Admin, Teacher scoped, Affairs, Accountant) · `GET /reports/fees` (Admin, Accountant) · `GET /reports/results?studentId=` (Admin, Teacher assigned, Parent children, Student own) |
| Dashboards | `GET /dashboards/admin` (Admin) · `GET /dashboards/teacher` (Teacher) · `GET /dashboards/student` (Student) · `GET /dashboards/parent` (Parent) · `GET /dashboards/affairs` (Affairs) · `GET /dashboards/accountant` (Admin, Accountant) |

## How the frontend connects

- API base URL: `http://localhost:5000` (Swagger: `http://localhost:5000/swagger`).
- Login first (`POST /api/auth/login`), store the returned `token`, and send
  `Authorization: Bearer <token>` with every request.
- Read `isSuccess` / `error.message` from every response — error messages are
  human-readable and safe to show (e.g. "Class '1A' is full (capacity 30).").
- Dashboards are role-specific: after login, call the dashboard endpoint that
  matches the logged-in `role` (`/api/dashboards/admin|teacher|student|parent|affairs|accountant`);
  the backend already filters everything to what that user may see.
- CORS is open (`AllowAnyOrigin`) for local development — restrict it to the
  frontend origin before deploying.

## Security notes

- Passwords are hashed with SHA-256 + a random per-password salt
  (`PasswordHasher`, stored as `salt.hash`). This is acceptable for a student
  project; for production, switch to ASP.NET Core Identity's PBKDF2 hasher.
- JWT tokens expire after 8 hours (HMAC SHA-256). Change `Jwt:Key` in
  `appsettings.json` and keep it secret — never commit a real production key.
- Role checks use `[Authorize(Roles = "...")]` on controllers **and**
  ownership checks inside services, so frontend hiding alone is never the
  only protection.
