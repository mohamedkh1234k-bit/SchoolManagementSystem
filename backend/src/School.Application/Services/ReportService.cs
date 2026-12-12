using School.Application.Common;
using School.Application.DTOs;
using School.Application.Interfaces;
using School.Domain;
using School.Domain.Entities;

namespace School.Application.Services;

/// <summary>
/// Aggregate reports for the Reports page. Admin and Accountant see school
/// totals; a Teacher sees only their assigned classes (attendance) and the
/// subjects they teach (grades). Fee reports are Admin/Accountant only, and
/// calculated results follow student ownership (Student own, Parent children,
/// Teacher assigned classes, Admin all).
/// </summary>
public sealed class ReportService : IReportService
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public ReportService(IUnitOfWork uow, ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    public async Task<Result<List<AttendanceReportRowDto>>> GetAttendanceReportAsync(CancellationToken ct = default)
    {
        // Accountant reads reports school-wide (but cannot edit students/grades).
        var visibleClassIds = _currentUser.IsAccountant
            ? null
            : await Ownership.VisibleClassIdsAsync(_uow, _currentUser, ct);
        var classes = await _uow.Repository<SchoolClass>().GetAllAsync(ct);
        var enrollments = await _uow.Repository<StudentEnrollment>().GetAllAsync(ct);
        var allAttendance = await _uow.Repository<Attendance>().GetAllAsync(ct);

        var rows = new List<AttendanceReportRowDto>();
        foreach (var klass in classes
                     .Where(c => visibleClassIds is null || visibleClassIds.Contains(c.Id))
                     .OrderBy(c => c.Name))
        {
            var enrollmentIds = enrollments.Where(e => e.ClassId == klass.Id).Select(e => e.Id).ToHashSet();
            var records = allAttendance.Where(a => enrollmentIds.Contains(a.StudentEnrollmentId)).ToList();
            var attended = records.Count(a => a.Status is AttendanceStatus.Present or AttendanceStatus.Late);
            rows.Add(new AttendanceReportRowDto
            {
                ClassId = klass.Id,
                ClassName = klass.Name,
                TotalRecords = records.Count,
                Present = records.Count(a => a.Status == AttendanceStatus.Present),
                Absent = records.Count(a => a.Status == AttendanceStatus.Absent),
                Late = records.Count(a => a.Status == AttendanceStatus.Late),
                Excused = records.Count(a => a.Status == AttendanceStatus.Excused),
                AttendanceRate = records.Count == 0
                    ? null
                    : Math.Round(attended * 100.0 / records.Count)
            });
        }
        return Result<List<AttendanceReportRowDto>>.Success(rows);
    }

    public async Task<Result<List<GradesReportRowDto>>> GetGradesReportAsync(CancellationToken ct = default)
    {
        // Teachers only see the subjects they teach; Admins see all subjects.
        HashSet<int>? visibleSubjectIds = null;
        if (_currentUser.IsTeacher)
        {
            if (_currentUser.LinkedTeacherId is null)
                return Result<List<GradesReportRowDto>>.Failure(Error.Forbidden("No teacher profile is linked to this account."));
            var assignments = await _uow.Repository<TeachingAssignment>()
                .FindAsync(a => a.TeacherId == _currentUser.LinkedTeacherId.Value && a.IsActive, ct);
            var gradeSubjectIds = assignments.Select(a => a.GradeSubjectId).ToHashSet();
            var gradeSubjects = await _uow.Repository<GradeSubject>().GetAllAsync(ct);
            visibleSubjectIds = gradeSubjects
                .Where(gs => gradeSubjectIds.Contains(gs.Id))
                .Select(gs => gs.SubjectId).ToHashSet();
        }

        var subjects = await _uow.Repository<Subject>().GetAllAsync(ct);
        var allGradeSubjects = await _uow.Repository<GradeSubject>().GetAllAsync(ct);
        var assessments = await _uow.Repository<Assessment>().GetAllAsync(ct);
        var grades = await _uow.Repository<StudentGrade>().GetAllAsync(ct);

        var rows = new List<GradesReportRowDto>();
        foreach (var subject in subjects
                     .Where(s => visibleSubjectIds is null || visibleSubjectIds.Contains(s.Id))
                     .OrderBy(s => s.Name))
        {
            var gsIds = allGradeSubjects.Where(gs => gs.SubjectId == subject.Id).Select(gs => gs.Id).ToHashSet();
            var subjectAssessments = assessments.Where(a => gsIds.Contains(a.GradeSubjectId)).ToList();
            var assessmentIds = subjectAssessments.Select(a => a.Id).ToHashSet();
            var subjectGrades = grades.Where(g => assessmentIds.Contains(g.AssessmentId)).ToList();
            rows.Add(new GradesReportRowDto
            {
                SubjectId = subject.Id,
                SubjectName = subject.Name,
                GradesCount = subjectGrades.Count,
                AverageScore = subjectGrades.Count == 0
                    ? null
                    : Math.Round(subjectGrades.Average(g => (double)g.Score), 1),
                MaxScore = subjectAssessments.Count == 0
                    ? null
                    : subjectAssessments.Max(a => a.MaxScore)
            });
        }
        return Result<List<GradesReportRowDto>>.Success(rows);
    }

    public async Task<Result<StudentsReportDto>> GetStudentsReportAsync(CancellationToken ct = default)
    {
        if (_currentUser.IsStudent || _currentUser.IsParent)
            return Result<StudentsReportDto>.Failure(
                Error.Forbidden("Student totals reports are not available to Student or Parent accounts."));

        // Teacher totals cover only assigned classes; Admin / Accountant /
        // Affairs see the whole school.
        HashSet<int>? visibleClassIds = null;
        if (_currentUser.IsTeacher)
        {
            if (_currentUser.LinkedTeacherId is null)
                return Result<StudentsReportDto>.Failure(Error.Forbidden("No teacher profile is linked to this account."));
            visibleClassIds = await Ownership.AssignedClassIdsAsync(_uow, _currentUser.LinkedTeacherId.Value, ct);
        }

        var students = await _uow.Repository<Student>().GetAllAsync(ct);
        var activeStudentIds = students.Where(s => s.IsActive).Select(s => s.Id).ToHashSet();
        var classes = await _uow.Repository<SchoolClass>().GetAllAsync(ct);
        var gradeLevels = await _uow.Repository<GradeLevel>().GetAllAsync(ct);
        var stages = await _uow.Repository<EducationalStage>().GetAllAsync(ct);
        var enrollments = await _uow.Repository<StudentEnrollment>().GetAllAsync(ct);
        var activeEnrollments = enrollments
            .Where(e => e.Status == EnrollmentStatus.Active && activeStudentIds.Contains(e.StudentId))
            .ToList();

        var classRows = new List<ClassStudentCountDto>();
        foreach (var klass in classes
                     .Where(c => c.IsActive && (visibleClassIds is null || visibleClassIds.Contains(c.Id)))
                     .OrderBy(c => c.Name))
        {
            var grade = gradeLevels.FirstOrDefault(g => g.Id == klass.GradeLevelId);
            var stage = grade is null ? null : stages.FirstOrDefault(s => s.Id == grade.EducationalStageId);
            classRows.Add(new ClassStudentCountDto
            {
                ClassId = klass.Id,
                ClassName = klass.Name,
                GradeLevelName = grade?.Name ?? string.Empty,
                StageName = stage?.Name ?? string.Empty,
                ActiveStudents = activeEnrollments
                    .Where(e => e.ClassId == klass.Id)
                    .Select(e => e.StudentId).Distinct().Count()
            });
        }

        var stageRows = new List<StageStudentCountDto>();
        foreach (var stage in stages.Where(s => s.IsActive).OrderBy(s => s.Name))
        {
            var gradeIds = gradeLevels.Where(g => g.EducationalStageId == stage.Id).Select(g => g.Id).ToHashSet();
            var stageClassIds = classes
                .Where(c => c.IsActive && gradeIds.Contains(c.GradeLevelId) &&
                            (visibleClassIds is null || visibleClassIds.Contains(c.Id)))
                .Select(c => c.Id).ToHashSet();
            if (visibleClassIds is not null && stageClassIds.Count == 0) continue;
            stageRows.Add(new StageStudentCountDto
            {
                StageId = stage.Id,
                StageName = stage.Name,
                ActiveStudents = activeEnrollments
                    .Where(e => stageClassIds.Contains(e.ClassId))
                    .Select(e => e.StudentId).Distinct().Count()
            });
        }

        var enrolledIds = activeEnrollments
            .Where(e => visibleClassIds is null || visibleClassIds.Contains(e.ClassId))
            .Select(e => e.StudentId).Distinct().ToHashSet();
        var totalActive = visibleClassIds is null ? activeStudentIds.Count : enrolledIds.Count;
        return Result<StudentsReportDto>.Success(new StudentsReportDto
        {
            TotalActiveStudents = totalActive,
            EnrolledActiveStudents = enrolledIds.Count,
            UnenrolledActiveStudents = Math.Max(0, totalActive - enrolledIds.Count),
            Classes = classRows,
            Stages = stageRows
        });
    }

    public async Task<Result<FeesReportDto>> GetFeesReportAsync(CancellationToken ct = default)
    {
        if (!FinanceRules.IsManager(_currentUser))
            return Result<FeesReportDto>.Failure(
                Error.Forbidden("Only an Admin or Accountant can view fee reports."));
        var fees = (await _uow.Repository<Fee>().GetAllAsync(ct)).Where(f => f.IsActive).ToList();
        var feeIds = fees.Select(f => f.Id).ToHashSet();
        var payments = (await _uow.Repository<Payment>().GetAllAsync(ct))
            .Where(p => feeIds.Contains(p.FeeId)).ToList();
        var today = DateTime.UtcNow.Date;

        var overdueFees = new List<FeeResponse>();
        var paidCount = 0;
        var partialCount = 0;
        var unpaidCount = 0;
        foreach (var fee in fees.OrderBy(f => f.DueDate).ThenBy(f => f.Id))
        {
            var paid = payments.Where(p => p.FeeId == fee.Id).Sum(p => p.Amount);
            switch (FinanceRules.StatusFor(fee, paid, today))
            {
                case FeeStatus.Paid: paidCount++; break;
                case FeeStatus.Partial: partialCount++; break;
                case FeeStatus.Unpaid: unpaidCount++; break;
                case FeeStatus.Overdue:
                    overdueFees.Add(await FeeService.ToResponseAsync(_uow, fee, ct));
                    break;
            }
        }

        var totalDue = fees.Sum(f => f.Amount);
        var totalCollected = payments.Sum(p => p.Amount);
        return Result<FeesReportDto>.Success(new FeesReportDto
        {
            TotalDue = totalDue,
            TotalCollected = totalCollected,
            Outstanding = Math.Max(0, totalDue - totalCollected),
            TotalFees = fees.Count,
            PaidCount = paidCount,
            PartialCount = partialCount,
            UnpaidCount = unpaidCount,
            OverdueCount = overdueFees.Count,
            OverdueFees = overdueFees
        });
    }

    private static string LetterGrade(double percentage) => percentage switch
    {
        >= 90 => "A",
        >= 80 => "B",
        >= 70 => "C",
        >= 60 => "D",
        _ => "F"
    };

    /// <summary>Calculated results for one student: average percentage per
    /// subject (score / MaxScore), overall percentage and letter grade.</summary>
    public async Task<Result<StudentResultsDto>> GetResultsAsync(int studentId, CancellationToken ct = default)
    {
        // Results follow student ownership; Affairs and Accountant are not
        // part of this contract even though Affairs can view basic records.
        if (_currentUser.IsAffairs || _currentUser.IsAccountant)
            return Result<StudentResultsDto>.Failure(
                Error.Forbidden("Calculated results are available to Admin, the student, their parents and their teachers."));
        var allowed = await Ownership.CanViewStudentAsync(_uow, _currentUser, studentId, ct);
        if (!allowed.IsSuccess) return Result<StudentResultsDto>.Failure(allowed.Error!);
        var student = await _uow.Repository<Student>().GetByIdAsync(studentId, ct);
        if (student is null) return Result<StudentResultsDto>.Failure(Error.NotFound("Student"));

        var enrollments = await _uow.Repository<StudentEnrollment>()
            .FindAsync(e => e.StudentId == studentId, ct);
        var enrollmentIds = enrollments.Select(e => e.Id).ToHashSet();
        var grades = (await _uow.Repository<StudentGrade>().GetAllAsync(ct))
            .Where(g => enrollmentIds.Contains(g.StudentEnrollmentId)).ToList();
        var assessments = await _uow.Repository<Assessment>().GetAllAsync(ct);
        var gradeSubjects = await _uow.Repository<GradeSubject>().GetAllAsync(ct);
        var subjects = await _uow.Repository<Subject>().GetAllAsync(ct);

        var percentagesBySubject = new Dictionary<int, List<double>>();
        var allPercentages = new List<double>();
        foreach (var grade in grades)
        {
            var assessment = assessments.FirstOrDefault(a => a.Id == grade.AssessmentId);
            if (assessment is null || assessment.MaxScore <= 0) continue;
            var gradeSubject = gradeSubjects.FirstOrDefault(gs => gs.Id == assessment.GradeSubjectId);
            if (gradeSubject is null) continue;
            var percentage = (double)grade.Score / (double)assessment.MaxScore * 100;
            allPercentages.Add(percentage);
            if (!percentagesBySubject.TryGetValue(gradeSubject.SubjectId, out var list))
                percentagesBySubject[gradeSubject.SubjectId] = list = new List<double>();
            list.Add(percentage);
        }

        var subjectRows = percentagesBySubject
            .Select(pair =>
            {
                var average = Math.Round(pair.Value.Average(), 1);
                return new SubjectResultDto
                {
                    SubjectId = pair.Key,
                    SubjectName = subjects.FirstOrDefault(s => s.Id == pair.Key)?.Name ?? string.Empty,
                    AveragePercentage = average,
                    LetterGrade = LetterGrade(average),
                    AssessmentCount = pair.Value.Count
                };
            })
            .OrderBy(r => r.SubjectName)
            .ToList();
        var overall = allPercentages.Count == 0 ? 0 : Math.Round(allPercentages.Average(), 1);
        return Result<StudentResultsDto>.Success(new StudentResultsDto
        {
            StudentId = student.Id,
            StudentName = student.FullName,
            Subjects = subjectRows,
            OverallPercentage = overall,
            LetterGrade = LetterGrade(overall),
            AssessmentCount = allPercentages.Count
        });
    }
}
