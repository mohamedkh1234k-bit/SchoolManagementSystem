using School.Application.Common;
using School.Application.DTOs;
using School.Application.Interfaces;
using School.Domain;
using School.Domain.Entities;

namespace School.Application.Services;

/// <summary>
/// Every number on a dashboard comes from a real query and is filtered by
/// the caller's role — dashboards are never static demo data.
/// </summary>
public sealed class DashboardService : IDashboardService
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public DashboardService(IUnitOfWork uow, ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    public async Task<Result<AdminDashboardDto>> GetAdminDashboardAsync(CancellationToken ct = default)
    {
        var students = await _uow.Repository<Student>().CountAsync(s => s.IsActive, ct);
        var teachers = await _uow.Repository<Teacher>().CountAsync(t => t.IsActive, ct);
        var parents = await _uow.Repository<Parent>().CountAsync(p => p.IsActive, ct);
        var activeClasses = await _uow.Repository<SchoolClass>().CountAsync(c => c.IsActive, ct);
        var activeYear = await _uow.Repository<AcademicYear>()
            .FirstOrDefaultAsync(y => y.Status == AcademicYearStatus.Active, ct);

        var allAttendance = await _uow.Repository<Attendance>().GetAllAsync(ct);
        var counted = allAttendance.Where(a => a.Status is AttendanceStatus.Present or AttendanceStatus.Late or AttendanceStatus.Absent).ToList();
        var attended = counted.Count(a => a.Status is AttendanceStatus.Present or AttendanceStatus.Late);
        var attendanceRate = counted.Count == 0 ? 0 : Math.Round(attended * 100.0 / counted.Count, 1);

        var today = DateTime.UtcNow.Date;
        var todayRows = allAttendance.Where(a => a.Date.Date == today).ToList();
        var presentToday = todayRows.Count(a => a.Status is AttendanceStatus.Present or AttendanceStatus.Late);
        var absentToday = todayRows.Count(a => a.Status == AttendanceStatus.Absent);

        var recentEnrollments = await _uow.Repository<StudentEnrollment>().GetAllAsync(ct);
        var recent = recentEnrollments
            .OrderByDescending(e => e.EnrollmentDate).Take(5).ToList();
        var activities = new List<RecentActivityDto>();
        foreach (var e in recent)
        {
            var student = await _uow.Repository<Student>().GetByIdAsync(e.StudentId, ct);
            var klass = await _uow.Repository<SchoolClass>().GetByIdAsync(e.ClassId, ct);
            activities.Add(new RecentActivityDto
            {
                Description = $"{student?.FullName ?? "A student"} enrolled in {klass?.Name ?? "a class"} ({e.Status})",
                At = e.EnrollmentDate
            });
        }
        var recentAnnouncements = await _uow.Repository<Announcement>().GetAllAsync(ct);
        foreach (var a in recentAnnouncements.OrderByDescending(a => a.CreatedAt).Take(3))
            activities.Add(new RecentActivityDto { Description = $"Announcement: {a.Title}", At = a.CreatedAt });

        return Result<AdminDashboardDto>.Success(new AdminDashboardDto
        {
            TotalStudents = students,
            TotalTeachers = teachers,
            TotalParents = parents,
            ActiveClasses = activeClasses,
            CurrentAcademicYear = activeYear?.Name,
            AttendanceRate = attendanceRate,
            PresentToday = presentToday,
            AbsentToday = absentToday,
            RecentActivities = activities.OrderByDescending(a => a.At).Take(8).ToList()
        });
    }

    public async Task<Result<TeacherDashboardDto>> GetTeacherDashboardAsync(CancellationToken ct = default)
    {
        if (_currentUser.LinkedTeacherId is null)
            return Result<TeacherDashboardDto>.Failure(Error.Forbidden("No teacher profile is linked to this account."));
        var teacherId = _currentUser.LinkedTeacherId.Value;

        var assignments = await _uow.Repository<TeachingAssignment>()
            .FindAsync(a => a.TeacherId == teacherId && a.IsActive, ct);
        var classIds = assignments.Select(a => a.ClassId).Distinct().ToList();
        var classes = new List<ClassResponse>();
        foreach (var classId in classIds)
        {
            var klass = await _uow.Repository<SchoolClass>().GetByIdAsync(classId, ct);
            if (klass is not null) classes.Add(await ClassService.ToResponseAsync(_uow, klass, ct));
        }
        var subjectNames = new List<string>();
        foreach (var gsId in assignments.Select(a => a.GradeSubjectId).Distinct())
        {
            var gs = await _uow.Repository<GradeSubject>().GetByIdAsync(gsId, ct);
            if (gs is null) continue;
            var subject = await _uow.Repository<Subject>().GetByIdAsync(gs.SubjectId, ct);
            if (subject is not null && !subjectNames.Contains(subject.Name)) subjectNames.Add(subject.Name);
        }
        var today = DateTime.UtcNow.DayOfWeek;
        var entries = await _uow.Repository<TimetableEntry>()
            .FindAsync(t => t.TeacherId == teacherId && t.DayOfWeek == today, ct);
        var todaySchedule = new List<TimetableResponse>();
        foreach (var t in entries.OrderBy(t => t.StartTime))
            todaySchedule.Add(await TimetableService.ToResponseAsync(_uow, t, ct));

        var enrollments = await _uow.Repository<StudentEnrollment>()
            .FindAsync(e => classIds.Contains(e.ClassId) && e.Status == EnrollmentStatus.Active, ct);
        var totalStudents = enrollments.Select(e => e.StudentId).Distinct().Count();

        var allAttendance = await _uow.Repository<Attendance>().GetAllAsync(ct);
        var recordedToday = allAttendance.Count(a =>
            a.RecordedByTeacherId == teacherId && a.Date.Date == DateTime.UtcNow.Date);

        return Result<TeacherDashboardDto>.Success(new TeacherDashboardDto
        {
            MyClasses = classes,
            MySubjects = subjectNames,
            TodaySchedule = todaySchedule,
            TotalStudents = totalStudents,
            AttendanceRecordedToday = recordedToday
        });
    }

    public async Task<Result<StudentDashboardDto>> GetStudentDashboardAsync(CancellationToken ct = default)
    {
        if (_currentUser.LinkedStudentId is null)
            return Result<StudentDashboardDto>.Failure(Error.Forbidden("No student profile is linked to this account."));
        var studentId = _currentUser.LinkedStudentId.Value;
        var student = await _uow.Repository<Student>().GetByIdAsync(studentId, ct);
        if (student is null) return Result<StudentDashboardDto>.Failure(Error.NotFound("Student"));

        var enrollment = await Ownership.ActiveEnrollmentAsync(_uow, studentId, ct);
        string? className = null;
        var subjects = new List<string>();
        var timetable = new List<TimetableResponse>();
        if (enrollment is not null)
        {
            var klass = await _uow.Repository<SchoolClass>().GetByIdAsync(enrollment.ClassId, ct);
            className = klass?.Name;
            if (klass is not null)
            {
                var gradeSubjects = await _uow.Repository<GradeSubject>()
                    .FindAsync(gs => gs.GradeLevelId == klass.GradeLevelId && gs.AcademicYearId == klass.AcademicYearId, ct);
                foreach (var gs in gradeSubjects)
                {
                    var subject = await _uow.Repository<Subject>().GetByIdAsync(gs.SubjectId, ct);
                    if (subject is not null && !subjects.Contains(subject.Name)) subjects.Add(subject.Name);
                }
                var entries = await _uow.Repository<TimetableEntry>()
                    .FindAsync(t => t.ClassId == klass.Id, ct);
                foreach (var t in entries.OrderBy(t => t.DayOfWeek).ThenBy(t => t.StartTime))
                    timetable.Add(await TimetableService.ToResponseAsync(_uow, t, ct));
            }
        }

        var enrollments = await _uow.Repository<StudentEnrollment>().FindAsync(e => e.StudentId == studentId, ct);
        var enrollmentIds = enrollments.Select(e => e.Id).ToHashSet();
        var allGrades = await _uow.Repository<StudentGrade>().GetAllAsync(ct);
        var grades = new List<GradeResponse>();
        foreach (var g in allGrades.Where(g => enrollmentIds.Contains(g.StudentEnrollmentId)))
            grades.Add(await GradeService.ToResponseAsync(_uow, g, ct));
        var allAttendance = await _uow.Repository<Attendance>().GetAllAsync(ct);
        var attendance = new List<AttendanceResponse>();
        foreach (var a in allAttendance.Where(a => enrollmentIds.Contains(a.StudentEnrollmentId)).OrderByDescending(a => a.Date).Take(30))
            attendance.Add(await AttendanceService.ToResponseAsync(_uow, a, ct));

        return Result<StudentDashboardDto>.Success(new StudentDashboardDto
        {
            Profile = await StudentService.ToResponseAsync(_uow, student, ct),
            ClassName = className,
            Subjects = subjects,
            Grades = grades,
            Attendance = attendance,
            Timetable = timetable
        });
    }

    public async Task<Result<ParentDashboardDto>> GetParentDashboardAsync(CancellationToken ct = default)
    {
        if (_currentUser.LinkedParentId is null)
            return Result<ParentDashboardDto>.Failure(Error.Forbidden("No parent profile is linked to this account."));
        var parentId = _currentUser.LinkedParentId.Value;
        var links = await _uow.Repository<StudentParent>().FindAsync(sp => sp.ParentId == parentId, ct);

        var children = new List<ChildSummaryDto>();
        foreach (var link in links)
        {
            var student = await _uow.Repository<Student>().GetByIdAsync(link.StudentId, ct);
            if (student is null) continue;
            var enrollments = await _uow.Repository<StudentEnrollment>().FindAsync(e => e.StudentId == student.Id, ct);
            var enrollmentIds = enrollments.Select(e => e.Id).ToHashSet();
            var active = enrollments.FirstOrDefault(e => e.Status == EnrollmentStatus.Active);
            string? className = null;
            var timetable = new List<TimetableResponse>();
            if (active is not null)
            {
                var klass = await _uow.Repository<SchoolClass>().GetByIdAsync(active.ClassId, ct);
                className = klass?.Name;
                if (klass is not null)
                {
                    var entries = await _uow.Repository<TimetableEntry>().FindAsync(t => t.ClassId == klass.Id, ct);
                    foreach (var t in entries.OrderBy(t => t.DayOfWeek).ThenBy(t => t.StartTime))
                        timetable.Add(await TimetableService.ToResponseAsync(_uow, t, ct));
                }
            }
            var allAttendance = await _uow.Repository<Attendance>().GetAllAsync(ct);
            var childAttendance = allAttendance.Where(a => enrollmentIds.Contains(a.StudentEnrollmentId)).ToList();
            var counted = childAttendance.Where(a => a.Status is AttendanceStatus.Present or AttendanceStatus.Late or AttendanceStatus.Absent).ToList();
            var attended = counted.Count(a => a.Status is AttendanceStatus.Present or AttendanceStatus.Late);
            var rate = counted.Count == 0 ? 0 : Math.Round(attended * 100.0 / counted.Count, 1);

            var allGrades = await _uow.Repository<StudentGrade>().GetAllAsync(ct);
            var childGrades = allGrades.Where(g => enrollmentIds.Contains(g.StudentEnrollmentId)).ToList();
            double average = 0;
            if (childGrades.Count > 0)
            {
                var percents = new List<double>();
                foreach (var g in childGrades)
                {
                    var assessment = await _uow.Repository<Assessment>().GetByIdAsync(g.AssessmentId, ct);
                    if (assessment is not null && assessment.MaxScore > 0)
                        percents.Add((double)g.Score / (double)assessment.MaxScore * 100);
                }
                if (percents.Count > 0) average = Math.Round(percents.Average(), 1);
            }
            var recentGrades = new List<GradeResponse>();
            foreach (var g in childGrades.Take(5))
                recentGrades.Add(await GradeService.ToResponseAsync(_uow, g, ct));
            var recentAttendance = new List<AttendanceResponse>();
            foreach (var a in childAttendance.OrderByDescending(a => a.Date).Take(10))
                recentAttendance.Add(await AttendanceService.ToResponseAsync(_uow, a, ct));

            children.Add(new ChildSummaryDto
            {
                StudentId = student.Id,
                StudentName = student.FullName,
                ClassName = className,
                AttendanceRate = rate,
                AverageScore = average,
                RecentGrades = recentGrades,
                RecentAttendance = recentAttendance,
                Timetable = timetable
            });
        }

        var announcements = await _uow.Repository<Announcement>().GetAllAsync(ct);
        var visible = announcements
            .Where(a => a.Audience is AnnouncementAudience.All or AnnouncementAudience.Parents)
            .OrderByDescending(a => a.CreatedAt).Take(10).ToList();
        var announcementResponses = visible.Select(a => new AnnouncementResponse
        {
            Id = a.Id,
            Title = a.Title,
            Body = a.Body,
            Audience = a.Audience.ToString(),
            AcademicYearId = a.AcademicYearId,
            CreatedAt = a.CreatedAt
        }).ToList();

        return Result<ParentDashboardDto>.Success(new ParentDashboardDto
        {
            Children = children,
            Announcements = announcementResponses
        });
    }

    public async Task<Result<AffairsDashboardDto>> GetAffairsDashboardAsync(CancellationToken ct = default)
    {
        var totalStudents = await _uow.Repository<Student>().CountAsync(s => s.IsActive, ct);
        var enrollments = await _uow.Repository<StudentEnrollment>().GetAllAsync(ct);
        var activeEnrollments = enrollments.Count(e => e.Status == EnrollmentStatus.Active);
        var enrolledStudentIds = enrollments
            .Where(e => e.Status == EnrollmentStatus.Active)
            .Select(e => e.StudentId).ToHashSet();
        var activeStudents = await _uow.Repository<Student>().FindAsync(s => s.IsActive, ct);
        var unenrolledStudents = activeStudents.Count(s => !enrolledStudentIds.Contains(s.Id));

        var recent = enrollments.OrderByDescending(e => e.EnrollmentDate).Take(5).ToList();
        var activities = new List<RecentActivityDto>();
        foreach (var e in recent)
        {
            var student = await _uow.Repository<Student>().GetByIdAsync(e.StudentId, ct);
            var klass = await _uow.Repository<SchoolClass>().GetByIdAsync(e.ClassId, ct);
            activities.Add(new RecentActivityDto
            {
                Description = $"{student?.FullName ?? "A student"} enrolled in {klass?.Name ?? "a class"} ({e.Status})",
                At = e.EnrollmentDate
            });
        }

        return Result<AffairsDashboardDto>.Success(new AffairsDashboardDto
        {
            TotalStudents = totalStudents,
            ActiveEnrollments = activeEnrollments,
            UnenrolledStudents = unenrolledStudents,
            RecentEnrollments = activities
        });
    }

    public async Task<Result<AccountantDashboardDto>> GetAccountantDashboardAsync(CancellationToken ct = default)
    {
        if (!FinanceRules.IsManager(_currentUser))
            return Result<AccountantDashboardDto>.Failure(
                Error.Forbidden("Only an Admin or Accountant can view the accountant dashboard."));
        var fees = (await _uow.Repository<Fee>().GetAllAsync(ct)).Where(f => f.IsActive).ToList();
        var feeIds = fees.Select(f => f.Id).ToHashSet();
        var payments = (await _uow.Repository<Payment>().GetAllAsync(ct))
            .Where(p => feeIds.Contains(p.FeeId)).ToList();
        var today = DateTime.UtcNow.Date;
        var overdueCount = fees.Count(fee =>
            FinanceRules.StatusFor(
                fee,
                payments.Where(p => p.FeeId == fee.Id).Sum(p => p.Amount),
                today) == FeeStatus.Overdue);
        var recentPayments = new List<PaymentResponse>();
        foreach (var payment in payments
                     .OrderByDescending(p => p.PaymentDate).ThenByDescending(p => p.Id).Take(10))
            recentPayments.Add(await PaymentService.ToResponseAsync(_uow, payment, ct));

        var totalDue = fees.Sum(f => f.Amount);
        var totalCollected = payments.Sum(p => p.Amount);
        return Result<AccountantDashboardDto>.Success(new AccountantDashboardDto
        {
            TotalDue = totalDue,
            TotalCollected = totalCollected,
            Outstanding = Math.Max(0, totalDue - totalCollected),
            OverdueCount = overdueCount,
            RecentPayments = recentPayments
        });
    }
}
