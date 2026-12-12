using School.Application.Common;
using School.Application.DTOs;
using School.Application.Interfaces;
using School.Domain;
using School.Domain.Entities;

namespace School.Application.Services;

public sealed class AttendanceService : IAttendanceService
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public AttendanceService(IUnitOfWork uow, ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    internal static async Task<AttendanceResponse> ToResponseAsync(IUnitOfWork uow, Attendance a, CancellationToken ct)
    {
        var enrollment = await uow.Repository<StudentEnrollment>().GetByIdAsync(a.StudentEnrollmentId, ct);
        string studentName = string.Empty;
        if (enrollment is not null)
        {
            var student = await uow.Repository<Student>().GetByIdAsync(enrollment.StudentId, ct);
            studentName = student?.FullName ?? string.Empty;
        }
        var teacher = await uow.Repository<Teacher>().GetByIdAsync(a.RecordedByTeacherId, ct);
        return new AttendanceResponse
        {
            Id = a.Id,
            StudentEnrollmentId = a.StudentEnrollmentId,
            StudentName = studentName,
            Date = a.Date,
            Status = a.Status.ToString(),
            Notes = a.Notes,
            RecordedBy = teacher?.FullName ?? string.Empty
        };
    }

    /// <summary>Resolves who is recording. Teachers always record as themselves;
    /// an Admin must name the teacher (RecordedByTeacherId).</summary>
    private Result<int> ResolveRecorder(AttendanceCreateDto dto)
    {
        if (_currentUser.IsTeacher)
        {
            if (_currentUser.LinkedTeacherId is null)
                return Result<int>.Failure(Error.Forbidden("No teacher profile is linked to this account."));
            return Result<int>.Success(_currentUser.LinkedTeacherId.Value);
        }
        if (_currentUser.IsAdmin)
        {
            if (dto.RecordedByTeacherId is null)
                return Result<int>.Failure(Error.Validation("RecordedByTeacherId is required when an admin records attendance."));
            return Result<int>.Success(dto.RecordedByTeacherId.Value);
        }
        return Result<int>.Failure(Error.Forbidden("Only teachers (or admins on their behalf) can record attendance."));
    }

    private async Task<Result<Attendance>> ValidateRecordAsync(AttendanceCreateDto dto, int recorderId, CancellationToken ct)
    {
        if (!Enum.TryParse<AttendanceStatus>(dto.Status, true, out var status))
            return Result<Attendance>.Failure(Error.Validation($"Unknown attendance status '{dto.Status}'."));
        if (dto.Date.Date > DateTime.UtcNow.Date)
            return Result<Attendance>.Failure(Error.Validation("Cannot record attendance for a future date."));
        var enrollment = await _uow.Repository<StudentEnrollment>().GetByIdAsync(dto.StudentEnrollmentId, ct);
        if (enrollment is null) return Result<Attendance>.Failure(Error.NotFound("Enrollment"));
        if (enrollment.Status != EnrollmentStatus.Active)
            return Result<Attendance>.Failure(Error.Conflict("Cannot record attendance for a non-active enrollment."));
        var teacher = await _uow.Repository<Teacher>().GetByIdAsync(recorderId, ct);
        if (teacher is null) return Result<Attendance>.Failure(Error.NotFound("Teacher"));
        if (!teacher.IsActive) return Result<Attendance>.Failure(Error.Conflict("A disabled teacher cannot record attendance."));
        if (!await Ownership.TeacherTeachesClassAsync(_uow, recorderId, enrollment.ClassId, ct))
            return Result<Attendance>.Failure(Error.Forbidden("Teachers can only record attendance for their assigned classes."));
        var day = dto.Date.Date;
        if (await _uow.Repository<Attendance>().AnyAsync(
                a => a.StudentEnrollmentId == dto.StudentEnrollmentId && a.Date.Date == day, ct))
            return Result<Attendance>.Failure(Error.Conflict("Attendance is already recorded for this student on this date."));
        return Result<Attendance>.Success(new Attendance
        {
            StudentEnrollmentId = dto.StudentEnrollmentId,
            Date = day,
            Status = status,
            Notes = dto.Notes,
            RecordedByTeacherId = recorderId
        });
    }

    /// <summary>Plain list for GET /api/attendance (optional ?date= filter).
    /// Role-scoped: Admin/Affairs see all; Teacher sees assigned classes;
    /// Student sees own rows; Parent sees children's rows.</summary>
    public async Task<Result<List<AttendanceResponse>>> GetAllAsync(DateTime? date = null, CancellationToken ct = default)
    {
        var visibleEnrollmentIds = await Ownership.VisibleEnrollmentIdsAsync(_uow, _currentUser, ct);
        var all = date is null
            ? await _uow.Repository<Attendance>().GetAllAsync(ct)
            : await _uow.Repository<Attendance>().FindAsync(a => a.Date.Date == date.Value.Date, ct);
        var result = new List<AttendanceResponse>();
        foreach (var a in all
                     .Where(a => visibleEnrollmentIds is null || visibleEnrollmentIds.Contains(a.StudentEnrollmentId))
                     .OrderByDescending(a => a.Date))
            result.Add(await ToResponseAsync(_uow, a, ct));
        return Result<List<AttendanceResponse>>.Success(result);
    }

    public async Task<Result<List<AttendanceResponse>>> GetByClassAsync(int classId, DateTime date, CancellationToken ct = default)
    {
        var allowed = await Ownership.CanViewClassAsync(_uow, _currentUser, classId, ct);
        if (!allowed.IsSuccess) return Result<List<AttendanceResponse>>.Failure(allowed.Error!);
        var enrollments = await _uow.Repository<StudentEnrollment>()
            .FindAsync(e => e.ClassId == classId, ct);
        var enrollmentIds = enrollments.Select(e => e.Id).ToHashSet();
        var day = date.Date;
        var all = await _uow.Repository<Attendance>()
            .FindAsync(a => a.Date.Date == day, ct);
        var result = new List<AttendanceResponse>();
        foreach (var a in all.Where(a => enrollmentIds.Contains(a.StudentEnrollmentId)))
            result.Add(await ToResponseAsync(_uow, a, ct));
        return Result<List<AttendanceResponse>>.Success(result);
    }

    public async Task<Result<List<AttendanceResponse>>> GetByStudentAsync(int studentId, CancellationToken ct = default)
    {
        var allowed = await Ownership.CanViewStudentAsync(_uow, _currentUser, studentId, ct);
        if (!allowed.IsSuccess) return Result<List<AttendanceResponse>>.Failure(allowed.Error!);
        var enrollments = await _uow.Repository<StudentEnrollment>()
            .FindAsync(e => e.StudentId == studentId, ct);
        var enrollmentIds = enrollments.Select(e => e.Id).ToHashSet();
        var all = await _uow.Repository<Attendance>().GetAllAsync(ct);
        var result = new List<AttendanceResponse>();
        foreach (var a in all.Where(a => enrollmentIds.Contains(a.StudentEnrollmentId)).OrderByDescending(a => a.Date))
            result.Add(await ToResponseAsync(_uow, a, ct));
        return Result<List<AttendanceResponse>>.Success(result);
    }

    public async Task<Result<AttendanceResponse>> RecordAsync(AttendanceCreateDto dto, CancellationToken ct = default)
    {
        var recorder = ResolveRecorder(dto);
        if (!recorder.IsSuccess) return Result<AttendanceResponse>.Failure(recorder.Error!);
        var validated = await ValidateRecordAsync(dto, recorder.Data, ct);
        if (!validated.IsSuccess) return Result<AttendanceResponse>.Failure(validated.Error!);
        var attendance = validated.Data!;
        await _uow.Repository<Attendance>().AddAsync(attendance, ct);
        // Absent -> notify linked parents who opted in (same transaction).
        await NotificationService.CreateAbsenceNotificationsAsync(_uow, attendance, ct);
        await _uow.SaveChangesAsync(ct);
        return Result<AttendanceResponse>.Success(await ToResponseAsync(_uow, attendance, ct));
    }

    public async Task<Result<List<AttendanceResponse>>> RecordBulkAsync(BulkAttendanceDto dto, CancellationToken ct = default)
    {
        var recorder = ResolveRecorder(new AttendanceCreateDto { RecordedByTeacherId = dto.RecordedByTeacherId });
        if (!recorder.IsSuccess) return Result<List<AttendanceResponse>>.Failure(recorder.Error!);
        // Bulk recording goes through the same per-row validation; if any row
        // fails, nothing is saved.
        var prepared = new List<Attendance>();
        foreach (var item in dto.Items)
        {
            var enrollment = await _uow.Repository<StudentEnrollment>().GetByIdAsync(item.StudentEnrollmentId, ct);
            if (enrollment is null)
                return Result<List<AttendanceResponse>>.Failure(Error.NotFound("Enrollment"));
            if (enrollment.ClassId != dto.ClassId)
                return Result<List<AttendanceResponse>>.Failure(Error.Validation(
                    "All attendance rows in a bulk record must belong to the same class."));
            var single = new AttendanceCreateDto
            {
                StudentEnrollmentId = item.StudentEnrollmentId,
                Date = dto.Date,
                Status = item.Status,
                Notes = item.Notes,
                RecordedByTeacherId = null
            };
            var validated = await ValidateRecordAsync(single, recorder.Data, ct);
            if (!validated.IsSuccess) return Result<List<AttendanceResponse>>.Failure(validated.Error!);
            prepared.Add(validated.Data!);
        }
        foreach (var a in prepared) await _uow.Repository<Attendance>().AddAsync(a, ct);
        // Absent rows notify linked parents who opted in (same transaction).
        foreach (var a in prepared)
            await NotificationService.CreateAbsenceNotificationsAsync(_uow, a, ct);
        await _uow.SaveChangesAsync(ct);
        var result = new List<AttendanceResponse>();
        foreach (var a in prepared) result.Add(await ToResponseAsync(_uow, a, ct));
        return Result<List<AttendanceResponse>>.Success(result);
    }
}

public sealed class AssessmentService : IAssessmentService
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public AssessmentService(IUnitOfWork uow, ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    internal static async Task<AssessmentResponse> ToResponseAsync(IUnitOfWork uow, Assessment a, CancellationToken ct)
    {
        var gs = await uow.Repository<GradeSubject>().GetByIdAsync(a.GradeSubjectId, ct);
        string subjectName = string.Empty;
        if (gs is not null)
        {
            var subject = await uow.Repository<Subject>().GetByIdAsync(gs.SubjectId, ct);
            subjectName = subject?.Name ?? string.Empty;
        }
        var klass = await uow.Repository<SchoolClass>().GetByIdAsync(a.ClassId, ct);
        return new AssessmentResponse
        {
            Id = a.Id,
            Name = a.Name,
            GradeSubjectId = a.GradeSubjectId,
            SubjectName = subjectName,
            ClassId = a.ClassId,
            ClassName = klass?.Name ?? string.Empty,
            AssessmentDate = a.AssessmentDate,
            MaxScore = a.MaxScore
        };
    }

    public async Task<Result<List<AssessmentResponse>>> GetAllAsync(int? classId = null, CancellationToken ct = default)
    {
        // Role scoping: Admin/Affairs see all; Teacher sees assessments in
        // assigned classes; Student sees own class; Parent sees children's classes.
        var visibleClassIds = await Ownership.VisibleClassIdsAsync(_uow, _currentUser, ct);
        var all = classId is null
            ? await _uow.Repository<Assessment>().GetAllAsync(ct)
            : await _uow.Repository<Assessment>().FindAsync(a => a.ClassId == classId.Value, ct);
        var result = new List<AssessmentResponse>();
        foreach (var a in all
                     .Where(a => visibleClassIds is null || visibleClassIds.Contains(a.ClassId))
                     .OrderByDescending(a => a.AssessmentDate))
            result.Add(await ToResponseAsync(_uow, a, ct));
        return Result<List<AssessmentResponse>>.Success(result);
    }

    public async Task<Result<AssessmentResponse>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var assessment = await _uow.Repository<Assessment>().GetByIdAsync(id, ct);
        if (assessment is null) return Result<AssessmentResponse>.Failure(Error.NotFound("Assessment"));
        var allowed = await Ownership.CanViewClassAsync(_uow, _currentUser, assessment.ClassId, ct);
        if (!allowed.IsSuccess) return Result<AssessmentResponse>.Failure(allowed.Error!);
        return Result<AssessmentResponse>.Success(await ToResponseAsync(_uow, assessment, ct));
    }

    public async Task<Result<AssessmentResponse>> CreateAsync(AssessmentCreateDto dto, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dto.Name))
            return Result<AssessmentResponse>.Failure(Error.Validation("Assessment name is required."));
        if (dto.MaxScore <= 0)
            return Result<AssessmentResponse>.Failure(Error.Validation("MaxScore must be greater than zero."));
        var gs = await _uow.Repository<GradeSubject>().GetByIdAsync(dto.GradeSubjectId, ct);
        if (gs is null) return Result<AssessmentResponse>.Failure(Error.NotFound("Grade subject"));
        var klass = await _uow.Repository<SchoolClass>().GetByIdAsync(dto.ClassId, ct);
        if (klass is null) return Result<AssessmentResponse>.Failure(Error.NotFound("Class"));
        if (gs.GradeLevelId != klass.GradeLevelId || gs.AcademicYearId != klass.AcademicYearId)
            return Result<AssessmentResponse>.Failure(Error.Validation(
                "The assessment subject is not allocated to this class's grade in this academic year."));
        if (_currentUser.IsTeacher)
        {
            if (_currentUser.LinkedTeacherId is null)
                return Result<AssessmentResponse>.Failure(Error.Forbidden("No teacher profile is linked to this account."));
            if (!await Ownership.TeacherTeachesAsync(_uow, _currentUser.LinkedTeacherId.Value, dto.ClassId, dto.GradeSubjectId, ct))
                return Result<AssessmentResponse>.Failure(Error.Forbidden(
                    "Teachers can only create assessments for subjects and classes assigned to them."));
        }
        var assessment = new Assessment
        {
            Name = dto.Name.Trim(),
            GradeSubjectId = dto.GradeSubjectId,
            ClassId = dto.ClassId,
            AssessmentDate = dto.AssessmentDate,
            MaxScore = dto.MaxScore
        };
        await _uow.Repository<Assessment>().AddAsync(assessment, ct);
        await _uow.SaveChangesAsync(ct);
        return Result<AssessmentResponse>.Success(await ToResponseAsync(_uow, assessment, ct));
    }

    public async Task<Result> DeleteAsync(int id, CancellationToken ct = default)
    {
        var assessment = await _uow.Repository<Assessment>().GetByIdAsync(id, ct);
        if (assessment is null) return Result.Failure(Error.NotFound("Assessment"));
        if (await _uow.Repository<StudentGrade>().AnyAsync(g => g.AssessmentId == id, ct))
            return Result.Failure(Error.Conflict("Cannot delete an assessment that already has grades."));
        _uow.Repository<Assessment>().Remove(assessment);
        await _uow.SaveChangesAsync(ct);
        return Result.Success();
    }
}

public sealed class GradeService : IGradeService
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public GradeService(IUnitOfWork uow, ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    internal static async Task<GradeResponse> ToResponseAsync(IUnitOfWork uow, StudentGrade g, CancellationToken ct)
    {
        var assessment = await uow.Repository<Assessment>().GetByIdAsync(g.AssessmentId, ct);
        var enrollment = await uow.Repository<StudentEnrollment>().GetByIdAsync(g.StudentEnrollmentId, ct);
        string studentName = string.Empty;
        if (enrollment is not null)
        {
            var student = await uow.Repository<Student>().GetByIdAsync(enrollment.StudentId, ct);
            studentName = student?.FullName ?? string.Empty;
        }
        return new GradeResponse
        {
            Id = g.Id,
            AssessmentId = g.AssessmentId,
            AssessmentName = assessment?.Name ?? string.Empty,
            StudentEnrollmentId = g.StudentEnrollmentId,
            StudentName = studentName,
            Score = g.Score,
            MaxScore = assessment?.MaxScore ?? 0,
            Notes = g.Notes
        };
    }

    /// <summary>Plain list for GET /api/grades. Role-scoped: Admin/Affairs see
    /// all; Teacher sees grades in assigned classes; Student sees own grades;
    /// Parent sees children's grades.</summary>
    public async Task<Result<List<GradeResponse>>> GetAllAsync(CancellationToken ct = default)
    {
        var visibleEnrollmentIds = await Ownership.VisibleEnrollmentIdsAsync(_uow, _currentUser, ct);
        var all = await _uow.Repository<StudentGrade>().GetAllAsync(ct);
        var result = new List<GradeResponse>();
        foreach (var g in all.Where(g => visibleEnrollmentIds is null || visibleEnrollmentIds.Contains(g.StudentEnrollmentId)))
            result.Add(await ToResponseAsync(_uow, g, ct));
        return Result<List<GradeResponse>>.Success(result);
    }

    public async Task<Result<List<GradeResponse>>> GetByAssessmentAsync(int assessmentId, CancellationToken ct = default)
    {
        var assessment = await _uow.Repository<Assessment>().GetByIdAsync(assessmentId, ct);
        if (assessment is null) return Result<List<GradeResponse>>.Failure(Error.NotFound("Assessment"));
        var allowed = await Ownership.CanViewClassAsync(_uow, _currentUser, assessment.ClassId, ct);
        if (!allowed.IsSuccess) return Result<List<GradeResponse>>.Failure(allowed.Error!);
        var grades = await _uow.Repository<StudentGrade>().FindAsync(g => g.AssessmentId == assessmentId, ct);
        var result = new List<GradeResponse>();
        foreach (var g in grades) result.Add(await ToResponseAsync(_uow, g, ct));
        return Result<List<GradeResponse>>.Success(result);
    }

    public async Task<Result<List<GradeResponse>>> GetByStudentAsync(int studentId, CancellationToken ct = default)
    {
        var allowed = await Ownership.CanViewStudentAsync(_uow, _currentUser, studentId, ct);
        if (!allowed.IsSuccess) return Result<List<GradeResponse>>.Failure(allowed.Error!);
        var enrollments = await _uow.Repository<StudentEnrollment>().FindAsync(e => e.StudentId == studentId, ct);
        var enrollmentIds = enrollments.Select(e => e.Id).ToHashSet();
        var all = await _uow.Repository<StudentGrade>().GetAllAsync(ct);
        var result = new List<GradeResponse>();
        foreach (var g in all.Where(g => enrollmentIds.Contains(g.StudentEnrollmentId)))
            result.Add(await ToResponseAsync(_uow, g, ct));
        return Result<List<GradeResponse>>.Success(result);
    }

    public async Task<Result<GradeResponse>> RecordAsync(GradeCreateDto dto, CancellationToken ct = default)
    {
        var assessment = await _uow.Repository<Assessment>().GetByIdAsync(dto.AssessmentId, ct);
        if (assessment is null) return Result<GradeResponse>.Failure(Error.NotFound("Assessment"));
        if (dto.Score < 0)
            return Result<GradeResponse>.Failure(Error.Validation("Score cannot be negative."));
        if (dto.Score > assessment.MaxScore)
            return Result<GradeResponse>.Failure(Error.Validation($"Score cannot exceed MaxScore ({assessment.MaxScore})."));
        var enrollment = await _uow.Repository<StudentEnrollment>().GetByIdAsync(dto.StudentEnrollmentId, ct);
        if (enrollment is null) return Result<GradeResponse>.Failure(Error.NotFound("Enrollment"));
        if (enrollment.ClassId != assessment.ClassId)
            return Result<GradeResponse>.Failure(Error.Validation("The student is not enrolled in the assessment's class."));
        if (enrollment.Status != EnrollmentStatus.Active)
            return Result<GradeResponse>.Failure(Error.Conflict("Cannot grade a non-active enrollment."));
        if (await _uow.Repository<StudentGrade>().AnyAsync(g =>
                g.AssessmentId == dto.AssessmentId && g.StudentEnrollmentId == dto.StudentEnrollmentId, ct))
            return Result<GradeResponse>.Failure(Error.Conflict(
                "A grade already exists for this student in this assessment. Use update to change it."));
        if (_currentUser.IsAffairs)
        {
            // Affairs may only add grades when an Admin granted CanAddGrades.
            var gate = await Ownership.RequireAffairsPermissionAsync(
                _uow, _currentUser, p => p.CanAddGrades,
                "Student Affairs is not permitted to add grades.", ct);
            if (!gate.IsSuccess) return Result<GradeResponse>.Failure(gate.Error!);
        }
        if (_currentUser.IsTeacher)
        {
            if (_currentUser.LinkedTeacherId is null)
                return Result<GradeResponse>.Failure(Error.Forbidden("No teacher profile is linked to this account."));
            if (!await Ownership.TeacherTeachesAsync(_uow, _currentUser.LinkedTeacherId.Value, assessment.ClassId, assessment.GradeSubjectId, ct))
                return Result<GradeResponse>.Failure(Error.Forbidden(
                    "Teachers can only enter grades for subjects and classes assigned to them."));
        }
        var grade = new StudentGrade
        {
            AssessmentId = dto.AssessmentId,
            StudentEnrollmentId = dto.StudentEnrollmentId,
            Score = dto.Score,
            Notes = dto.Notes
        };
        await _uow.Repository<StudentGrade>().AddAsync(grade, ct);
        await _uow.SaveChangesAsync(ct);
        return Result<GradeResponse>.Success(await ToResponseAsync(_uow, grade, ct));
    }

    public async Task<Result<GradeResponse>> UpdateAsync(int id, decimal score, string? notes, CancellationToken ct = default)
    {
        var grade = await _uow.Repository<StudentGrade>().GetByIdAsync(id, ct);
        if (grade is null) return Result<GradeResponse>.Failure(Error.NotFound("Grade"));
        var assessment = await _uow.Repository<Assessment>().GetByIdAsync(grade.AssessmentId, ct);
        if (assessment is null) return Result<GradeResponse>.Failure(Error.NotFound("Assessment"));
        if (score < 0)
            return Result<GradeResponse>.Failure(Error.Validation("Score cannot be negative."));
        if (score > assessment.MaxScore)
            return Result<GradeResponse>.Failure(Error.Validation($"Score cannot exceed MaxScore ({assessment.MaxScore})."));
        if (_currentUser.IsAffairs)
        {
            // Affairs may only change grades when an Admin granted CanAddGrades.
            var gate = await Ownership.RequireAffairsPermissionAsync(
                _uow, _currentUser, p => p.CanAddGrades,
                "Student Affairs is not permitted to add grades.", ct);
            if (!gate.IsSuccess) return Result<GradeResponse>.Failure(gate.Error!);
        }
        if (_currentUser.IsTeacher)
        {
            if (_currentUser.LinkedTeacherId is null)
                return Result<GradeResponse>.Failure(Error.Forbidden("No teacher profile is linked to this account."));
            if (!await Ownership.TeacherTeachesAsync(_uow, _currentUser.LinkedTeacherId.Value, assessment.ClassId, assessment.GradeSubjectId, ct))
                return Result<GradeResponse>.Failure(Error.Forbidden(
                    "Teachers can only update grades for subjects and classes assigned to them."));
        }
        grade.Score = score;
        grade.Notes = notes;
        _uow.Repository<StudentGrade>().Update(grade);
        await _uow.SaveChangesAsync(ct);
        return Result<GradeResponse>.Success(await ToResponseAsync(_uow, grade, ct));
    }
}
