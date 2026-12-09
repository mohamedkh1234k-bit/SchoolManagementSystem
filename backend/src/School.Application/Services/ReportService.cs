using School.Application.Common;
using School.Application.DTOs;
using School.Application.Interfaces;
using School.Domain;
using School.Domain.Entities;

namespace School.Application.Services;

/// <summary>
/// Aggregate reports for the Reports page. Admin sees every class/subject;
/// a Teacher sees only their assigned classes (attendance) and the subjects
/// they teach (grades).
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
        var visibleClassIds = await Ownership.VisibleClassIdsAsync(_uow, _currentUser, ct);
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
}
