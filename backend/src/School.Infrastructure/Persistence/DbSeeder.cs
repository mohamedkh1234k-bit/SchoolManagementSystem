using Microsoft.EntityFrameworkCore;
using School.Application.Interfaces;
using School.Domain;
using School.Domain.Entities;

namespace School.Infrastructure.Persistence;

/// <summary>
/// Seeds the demo data the frontend shows: 2025-2026 active year, 3 stages,
/// grades 1-12, 5 subjects, classes 1A/1B/2A, 3 teachers, 12 students,
/// 2 parents, assignments, one week of attendance, 2 assessments with
/// grades, a Mon-Thu timetable, tuition fees + payments, and demo login
/// accounts for every role (including Accountant).
/// Runs only when the database is empty.
/// </summary>
public static class DbSeeder
{
    public static async Task SeedAsync(AppDbContext db, IPasswordHasher hasher, CancellationToken ct = default)
    {
        if (await db.AcademicYears.AnyAsync(ct)) return;

        var year2526 = new AcademicYear
        {
            Name = "2025-2026",
            StartDate = new DateTime(2025, 9, 1),
            EndDate = new DateTime(2026, 6, 30),
            Status = AcademicYearStatus.Active
        };
        var year2627 = new AcademicYear
        {
            Name = "2026-2027",
            StartDate = new DateTime(2026, 9, 1),
            EndDate = new DateTime(2027, 6, 30),
            Status = AcademicYearStatus.Planned
        };
        db.AcademicYears.AddRange(year2526, year2627);
        await db.SaveChangesAsync(ct);

        var primary = new EducationalStage { Name = "Primary" };
        var preparatory = new EducationalStage { Name = "Preparatory" };
        var secondary = new EducationalStage { Name = "Secondary" };
        db.EducationalStages.AddRange(primary, preparatory, secondary);
        await db.SaveChangesAsync(ct);

        var grades = new List<GradeLevel>();
        for (var i = 1; i <= 6; i++) grades.Add(new GradeLevel { Name = $"Grade {i}", EducationalStageId = primary.Id });
        for (var i = 7; i <= 9; i++) grades.Add(new GradeLevel { Name = $"Grade {i}", EducationalStageId = preparatory.Id });
        for (var i = 10; i <= 12; i++) grades.Add(new GradeLevel { Name = $"Grade {i}", EducationalStageId = secondary.Id });
        db.GradeLevels.AddRange(grades);
        await db.SaveChangesAsync(ct);
        GradeLevel Grade(int n) => grades[n - 1];

        var math = new Subject { Name = "Mathematics" };
        var english = new Subject { Name = "English" };
        var arabic = new Subject { Name = "Arabic" };
        var science = new Subject { Name = "Science" };
        var history = new Subject { Name = "History" };
        db.Subjects.AddRange(math, english, arabic, science, history);
        await db.SaveChangesAsync(ct);

        var gradeSubjects = new List<GradeSubject>();
        foreach (var grade in new[] { Grade(1), Grade(2), Grade(3) })
        foreach (var subject in new[] { math, english, arabic, science })
            gradeSubjects.Add(new GradeSubject { SubjectId = subject.Id, GradeLevelId = grade.Id, AcademicYearId = year2526.Id });
        gradeSubjects.Add(new GradeSubject { SubjectId = history.Id, GradeLevelId = Grade(3).Id, AcademicYearId = year2526.Id });
        db.GradeSubjects.AddRange(gradeSubjects);
        await db.SaveChangesAsync(ct);
        GradeSubject Gs(int gradeNumber, Subject subject)
            => gradeSubjects.First(gs => gs.GradeLevelId == Grade(gradeNumber).Id && gs.SubjectId == subject.Id);

        var class1A = new SchoolClass { Name = "1A", Capacity = 30, AcademicYearId = year2526.Id, GradeLevelId = Grade(1).Id };
        var class1B = new SchoolClass { Name = "1B", Capacity = 30, AcademicYearId = year2526.Id, GradeLevelId = Grade(1).Id };
        var class2A = new SchoolClass { Name = "2A", Capacity = 30, AcademicYearId = year2526.Id, GradeLevelId = Grade(2).Id };
        db.Classes.AddRange(class1A, class1B, class2A);
        await db.SaveChangesAsync(ct);

        var ahmed = new Teacher { FullName = "Ahmed Hassan", Address = "12 Nile St, Tanta", PhoneNumber = "01000000001", HireDate = new DateTime(2020, 9, 1) };
        var sara = new Teacher { FullName = "Sara Ali", Address = "5 Station Rd, Tanta", PhoneNumber = "01000000002", HireDate = new DateTime(2021, 9, 1) };
        var omar = new Teacher { FullName = "Omar Khaled", Address = "8 Garden Ave, Tanta", PhoneNumber = "01000000003", HireDate = new DateTime(2019, 9, 1) };
        db.Teachers.AddRange(ahmed, sara, omar);
        await db.SaveChangesAsync(ct);

        var studentData = new (string Name, Gender Gender, int Year)[]
        {
            ("Youssef Mohamed", Gender.Male, 2018),
            ("Mariam Ahmed", Gender.Female, 2018),
            ("Omar Mostafa", Gender.Male, 2019),
            ("Jana Khaled", Gender.Female, 2018),
            ("Adam Ibrahim", Gender.Male, 2019),
            ("Laila Hassan", Gender.Female, 2018),
            ("Karim Adel", Gender.Male, 2019),
            ("Nour Samy", Gender.Female, 2018),
            ("Ziad Tarek", Gender.Male, 2017),
            ("Farida Wael", Gender.Female, 2017),
            ("Hassan Mahmoud", Gender.Male, 2017),
            ("Salma Reda", Gender.Female, 2017)
        };
        var students = studentData.Select((s, i) => new Student
        {
            FullName = s.Name,
            DateOfBirth = new DateTime(s.Year, 3 + (i % 9), 5 + (i % 20)),
            Gender = s.Gender,
            Address = $"{10 + i} School St, Tanta",
            PhoneNumber = $"010100000{i + 10:00}"
        }).ToList();
        db.Students.AddRange(students);
        await db.SaveChangesAsync(ct);

        var enrollments = new List<StudentEnrollment>();
        for (var i = 0; i < 5; i++)
            enrollments.Add(new StudentEnrollment { StudentId = students[i].Id, ClassId = class1A.Id, AcademicYearId = year2526.Id, EnrollmentDate = new DateTime(2025, 9, 1), Status = EnrollmentStatus.Active });
        for (var i = 5; i < 8; i++)
            enrollments.Add(new StudentEnrollment { StudentId = students[i].Id, ClassId = class1B.Id, AcademicYearId = year2526.Id, EnrollmentDate = new DateTime(2025, 9, 1), Status = EnrollmentStatus.Active });
        for (var i = 8; i < 12; i++)
            enrollments.Add(new StudentEnrollment { StudentId = students[i].Id, ClassId = class2A.Id, AcademicYearId = year2526.Id, EnrollmentDate = new DateTime(2025, 9, 1), Status = EnrollmentStatus.Active });
        db.Enrollments.AddRange(enrollments);
        await db.SaveChangesAsync(ct);

        var parent1 = new Parent { FullName = "Mohamed Ali", PhoneNumber = "01020000001", Email = "mohamed.ali@example.com", Address = "12 Nile St, Tanta" };
        var parent2 = new Parent { FullName = "Fatima Hassan", PhoneNumber = "01020000002", Email = "fatima.hassan@example.com", Address = "8 Garden Ave, Tanta" };
        db.Parents.AddRange(parent1, parent2);
        await db.SaveChangesAsync(ct);
        db.StudentParents.AddRange(
            new StudentParent { StudentId = students[0].Id, ParentId = parent1.Id, RelationshipType = "Father", IsPrimaryContact = true, CanReceiveNotifications = true },
            new StudentParent { StudentId = students[1].Id, ParentId = parent1.Id, RelationshipType = "Father", IsPrimaryContact = true, CanReceiveNotifications = true },
            new StudentParent { StudentId = students[2].Id, ParentId = parent2.Id, RelationshipType = "Mother", IsPrimaryContact = true, CanReceiveNotifications = true });
        await db.SaveChangesAsync(ct);

        db.TeachingAssignments.AddRange(
            new TeachingAssignment { TeacherId = ahmed.Id, ClassId = class1A.Id, GradeSubjectId = Gs(1, math).Id, AssignedDate = new DateTime(2025, 9, 1), IsActive = true },
            new TeachingAssignment { TeacherId = ahmed.Id, ClassId = class1B.Id, GradeSubjectId = Gs(1, math).Id, AssignedDate = new DateTime(2025, 9, 1), IsActive = true },
            new TeachingAssignment { TeacherId = ahmed.Id, ClassId = class2A.Id, GradeSubjectId = Gs(2, math).Id, AssignedDate = new DateTime(2025, 9, 1), IsActive = true },
            new TeachingAssignment { TeacherId = sara.Id, ClassId = class1A.Id, GradeSubjectId = Gs(1, english).Id, AssignedDate = new DateTime(2025, 9, 1), IsActive = true },
            new TeachingAssignment { TeacherId = sara.Id, ClassId = class1B.Id, GradeSubjectId = Gs(1, english).Id, AssignedDate = new DateTime(2025, 9, 1), IsActive = true },
            new TeachingAssignment { TeacherId = sara.Id, ClassId = class2A.Id, GradeSubjectId = Gs(2, english).Id, AssignedDate = new DateTime(2025, 9, 1), IsActive = true },
            new TeachingAssignment { TeacherId = omar.Id, ClassId = class1A.Id, GradeSubjectId = Gs(1, science).Id, AssignedDate = new DateTime(2025, 9, 1), IsActive = true },
            new TeachingAssignment { TeacherId = omar.Id, ClassId = class2A.Id, GradeSubjectId = Gs(2, science).Id, AssignedDate = new DateTime(2025, 9, 1), IsActive = true });
        await db.SaveChangesAsync(ct);

        // One school week of attendance: the last 5 weekdays ending yesterday.
        var days = new List<DateTime>();
        var cursor = DateTime.UtcNow.Date.AddDays(-1);
        while (days.Count < 5)
        {
            if (cursor.DayOfWeek is not DayOfWeek.Friday and not DayOfWeek.Saturday)
                days.Add(cursor);
            cursor = cursor.AddDays(-1);
        }
        days.Reverse();
        var attendances = new List<Attendance>();
        foreach (var enrollment in enrollments)
        {
            foreach (var day in days)
            {
                var status = AttendanceStatus.Present;
                if (enrollment.StudentId == students[1].Id && day == days[2]) status = AttendanceStatus.Absent;
                if (enrollment.StudentId == students[4].Id && day == days[1]) status = AttendanceStatus.Late;
                if (enrollment.StudentId == students[8].Id && day == days[0]) status = AttendanceStatus.Excused;
                attendances.Add(new Attendance
                {
                    StudentEnrollmentId = enrollment.Id,
                    Date = day,
                    Status = status,
                    RecordedByTeacherId = ahmed.Id
                });
            }
        }
        db.Attendances.AddRange(attendances);
        await db.SaveChangesAsync(ct);

        var mathQuiz = new Assessment
        {
            Name = "Math Quiz 1",
            GradeSubjectId = Gs(1, math).Id,
            ClassId = class1A.Id,
            AssessmentDate = days[4],
            MaxScore = 20
        };
        var englishQuiz = new Assessment
        {
            Name = "English Quiz 1",
            GradeSubjectId = Gs(1, english).Id,
            ClassId = class1A.Id,
            AssessmentDate = days[3],
            MaxScore = 20
        };
        db.Assessments.AddRange(mathQuiz, englishQuiz);
        await db.SaveChangesAsync(ct);
        var class1AEnrollments = enrollments.Where(e => e.ClassId == class1A.Id).ToList();
        var studentGrades = new List<StudentGrade>();
        for (var i = 0; i < class1AEnrollments.Count; i++)
        {
            studentGrades.Add(new StudentGrade { AssessmentId = mathQuiz.Id, StudentEnrollmentId = class1AEnrollments[i].Id, Score = 13 + (i * 2 % 8) });
            studentGrades.Add(new StudentGrade { AssessmentId = englishQuiz.Id, StudentEnrollmentId = class1AEnrollments[i].Id, Score = 14 + (i * 3 % 7) });
        }
        db.Grades.AddRange(studentGrades);
        await db.SaveChangesAsync(ct);

        db.TimetableEntries.AddRange(
            new TimetableEntry { ClassId = class1A.Id, GradeSubjectId = Gs(1, math).Id, TeacherId = ahmed.Id, DayOfWeek = DayOfWeek.Monday, StartTime = new TimeSpan(8, 0, 0), EndTime = new TimeSpan(8, 45, 0), Room = "101" },
            new TimetableEntry { ClassId = class1A.Id, GradeSubjectId = Gs(1, english).Id, TeacherId = sara.Id, DayOfWeek = DayOfWeek.Monday, StartTime = new TimeSpan(9, 0, 0), EndTime = new TimeSpan(9, 45, 0), Room = "101" },
            new TimetableEntry { ClassId = class1A.Id, GradeSubjectId = Gs(1, science).Id, TeacherId = omar.Id, DayOfWeek = DayOfWeek.Tuesday, StartTime = new TimeSpan(8, 0, 0), EndTime = new TimeSpan(8, 45, 0), Room = "Lab 1" },
            new TimetableEntry { ClassId = class1A.Id, GradeSubjectId = Gs(1, math).Id, TeacherId = ahmed.Id, DayOfWeek = DayOfWeek.Wednesday, StartTime = new TimeSpan(8, 0, 0), EndTime = new TimeSpan(8, 45, 0), Room = "101" },
            new TimetableEntry { ClassId = class1A.Id, GradeSubjectId = Gs(1, english).Id, TeacherId = sara.Id, DayOfWeek = DayOfWeek.Thursday, StartTime = new TimeSpan(9, 0, 0), EndTime = new TimeSpan(9, 45, 0), Room = "101" },
            new TimetableEntry { ClassId = class1B.Id, GradeSubjectId = Gs(1, math).Id, TeacherId = ahmed.Id, DayOfWeek = DayOfWeek.Monday, StartTime = new TimeSpan(10, 0, 0), EndTime = new TimeSpan(10, 45, 0), Room = "102" },
            new TimetableEntry { ClassId = class2A.Id, GradeSubjectId = Gs(2, science).Id, TeacherId = omar.Id, DayOfWeek = DayOfWeek.Tuesday, StartTime = new TimeSpan(10, 0, 0), EndTime = new TimeSpan(10, 45, 0), Room = "Lab 1" });
        await db.SaveChangesAsync(ct);

        db.Announcements.AddRange(
            new Announcement { Title = "Welcome to 2025-2026", Body = "Welcome back to school! Classes start on September 1st.", Audience = AnnouncementAudience.All, AcademicYearId = year2526.Id },
            new Announcement { Title = "Teachers meeting", Body = "Monthly teachers meeting on Thursday at 12:00 in the staff room.", Audience = AnnouncementAudience.Teachers, AcademicYearId = year2526.Id });
        await db.SaveChangesAsync(ct);

        // Tuition fees for every enrolled student: Grade 1 = 12000,
        // Grade 2 = 13000, with a deterministic Paid / Partial / Unpaid /
        // Overdue mix. Due dates are relative to seed day so the mix stays
        // visible whenever the demo database is first created.
        var seedToday = DateTime.UtcNow.Date;
        var fees = new List<Fee>();
        var payments = new List<Payment>();
        for (var i = 0; i < enrollments.Count; i++)
        {
            var enrollment = enrollments[i];
            var amount = enrollment.ClassId == class2A.Id ? 13000m : 12000m;
            var fee = new Fee
            {
                StudentId = enrollment.StudentId,
                AcademicYearId = year2526.Id,
                Title = "Tuition 2025-2026",
                Amount = amount,
                DueDate = i % 4 == 3 ? seedToday.AddDays(-15) : seedToday.AddDays(30),
                Notes = "Annual tuition fee",
                IsActive = true
            };
            fees.Add(fee);
            db.Fees.Add(fee);
        }
        await db.SaveChangesAsync(ct);
        for (var i = 0; i < fees.Count; i++)
        {
            var fee = fees[i];
            switch (i % 4)
            {
                case 0: // Paid in full
                    payments.Add(new Payment
                    {
                        FeeId = fee.Id, Amount = fee.Amount,
                        PaymentDate = seedToday.AddDays(-7), Method = PaymentMethod.Cash,
                        Reference = $"SEED-PAID-{i + 1}"
                    });
                    break;
                case 1: // Partially paid, not yet due
                    payments.Add(new Payment
                    {
                        FeeId = fee.Id, Amount = fee.Amount / 2,
                        PaymentDate = seedToday.AddDays(-5), Method = PaymentMethod.Transfer,
                        Reference = $"SEED-PART-{i + 1}"
                    });
                    break;
                case 3: // Overdue with a small part-payment
                    payments.Add(new Payment
                    {
                        FeeId = fee.Id, Amount = fee.Amount / 4,
                        PaymentDate = seedToday.AddDays(-20), Method = PaymentMethod.Card,
                        Reference = $"SEED-OVER-{i + 1}"
                    });
                    break;
                // case 2: Unpaid, not yet due — no payment row.
            }
        }
        db.Payments.AddRange(payments);
        await db.SaveChangesAsync(ct);

        // The seeded absence (Mariam Ahmed) also seeds its parent notification,
        // matching what AttendanceService creates for a live Absent record.
        db.Notifications.Add(new Notification
        {
            ParentId = parent1.Id,
            StudentId = students[1].Id,
            Type = NotificationType.Absence,
            Title = $"Absence: {students[1].FullName}",
            Body = $"{students[1].FullName} was marked absent on {days[2]:yyyy-MM-dd} (class 1A).",
            IsRead = false
        });
        await db.SaveChangesAsync(ct);

        var adminUser = new AppUser { FullName = "System Admin", Email = "admin@school.local", PasswordHash = hasher.Hash("Admin123!"), Role = UserRole.Admin };
        var affairsUser = new AppUser { FullName = "Student Affairs", Email = "affairs@school.local", PasswordHash = hasher.Hash("Affairs123!"), Role = UserRole.Affairs };
        db.Users.AddRange(
            adminUser,
            affairsUser,
            new AppUser { FullName = "Ahmed Hassan", Email = "ahmed@school.local", PasswordHash = hasher.Hash("Teacher123!"), Role = UserRole.Teacher, LinkedTeacherId = ahmed.Id },
            new AppUser { FullName = "Youssef Mohamed", Email = "student1@school.local", PasswordHash = hasher.Hash("Student123!"), Role = UserRole.Student, LinkedStudentId = students[0].Id },
            new AppUser { FullName = "Mohamed Ali", Email = "parent1@school.local", PasswordHash = hasher.Hash("Parent123!"), Role = UserRole.Parent, LinkedParentId = parent1.Id },
            new AppUser { FullName = "School Accountant", Email = "accountant@school.local", PasswordHash = hasher.Hash("Account123!"), Role = UserRole.Accountant });
        await db.SaveChangesAsync(ct);

        // The seeded Affairs user starts with the spec defaults: can create
        // Student/Teacher/Parent accounts, reset passwords and activate /
        // deactivate accounts; cannot create Admin/Affairs accounts, add
        // grades, edit/delete students or delete accounts until an Admin
        // grants it (PUT /api/admin/affairs-permissions/{userId}).
        db.AffairsPermissions.Add(new AffairsPermissions { UserId = affairsUser.Id });
        await db.SaveChangesAsync(ct);
    }
}
