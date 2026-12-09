using School.Application.Common;
using School.Application.DTOs;
using School.Application.Interfaces;
using School.Domain;
using School.Domain.Entities;

namespace School.Application.Services;

public sealed class ClassService : IClassService
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public ClassService(IUnitOfWork uow, ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    internal static async Task<ClassResponse> ToResponseAsync(IUnitOfWork uow, SchoolClass c, CancellationToken ct)
    {
        var year = await uow.Repository<AcademicYear>().GetByIdAsync(c.AcademicYearId, ct);
        var grade = await uow.Repository<GradeLevel>().GetByIdAsync(c.GradeLevelId, ct);
        var enrolled = await uow.Repository<StudentEnrollment>()
            .CountAsync(e => e.ClassId == c.Id && e.Status == EnrollmentStatus.Active, ct);
        return new ClassResponse
        {
            Id = c.Id,
            Name = c.Name,
            Capacity = c.Capacity,
            AcademicYearId = c.AcademicYearId,
            YearName = year?.Name ?? string.Empty,
            GradeLevelId = c.GradeLevelId,
            GradeName = grade?.Name ?? string.Empty,
            IsActive = c.IsActive,
            EnrolledCount = enrolled
        };
    }

    public async Task<Result<List<ClassResponse>>> GetAllAsync(int? academicYearId = null, CancellationToken ct = default)
    {
        // Role scoping: Admin/Affairs see all classes; Teacher sees assigned
        // classes; Student sees own class; Parent sees children's classes.
        var visibleIds = await Ownership.VisibleClassIdsAsync(_uow, _currentUser, ct);
        var all = academicYearId is null
            ? await _uow.Repository<SchoolClass>().GetAllAsync(ct)
            : await _uow.Repository<SchoolClass>().FindAsync(c => c.AcademicYearId == academicYearId.Value, ct);
        var result = new List<ClassResponse>();
        foreach (var c in all.Where(c => visibleIds is null || visibleIds.Contains(c.Id)).OrderBy(c => c.Name))
            result.Add(await ToResponseAsync(_uow, c, ct));
        return Result<List<ClassResponse>>.Success(result);
    }

    public async Task<Result<ClassResponse>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var allowed = await Ownership.CanViewClassAsync(_uow, _currentUser, id, ct);
        if (!allowed.IsSuccess) return Result<ClassResponse>.Failure(allowed.Error!);
        var klass = await _uow.Repository<SchoolClass>().GetByIdAsync(id, ct);
        return klass is null
            ? Result<ClassResponse>.Failure(Error.NotFound("Class"))
            : Result<ClassResponse>.Success(await ToResponseAsync(_uow, klass, ct));
    }

    public async Task<Result<ClassResponse>> CreateAsync(ClassCreateDto dto, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dto.Name))
            return Result<ClassResponse>.Failure(Error.Validation("Class name is required."));
        if (dto.Capacity <= 0)
            return Result<ClassResponse>.Failure(Error.Validation("Capacity must be greater than zero."));
        var year = await _uow.Repository<AcademicYear>().GetByIdAsync(dto.AcademicYearId, ct);
        if (year is null) return Result<ClassResponse>.Failure(Error.NotFound("Academic year"));
        if (year.Status is AcademicYearStatus.Cancelled or AcademicYearStatus.Completed)
            return Result<ClassResponse>.Failure(Error.Conflict($"Cannot create a class in a {year.Status} academic year."));
        var grade = await _uow.Repository<GradeLevel>().GetByIdAsync(dto.GradeLevelId, ct);
        if (grade is null) return Result<ClassResponse>.Failure(Error.NotFound("Grade level"));
        if (!grade.IsActive) return Result<ClassResponse>.Failure(Error.Conflict("Cannot create a class for a disabled grade."));
        var stage = await _uow.Repository<EducationalStage>().GetByIdAsync(grade.EducationalStageId, ct);
        if (stage is not null && !stage.IsActive)
            return Result<ClassResponse>.Failure(Error.Conflict("Cannot create a class for a grade in a disabled stage."));
        if (await _uow.Repository<SchoolClass>().AnyAsync(c =>
                c.Name == dto.Name.Trim() && c.GradeLevelId == dto.GradeLevelId && c.AcademicYearId == dto.AcademicYearId, ct))
            return Result<ClassResponse>.Failure(Error.Conflict(
                $"Class '{dto.Name.Trim()}' already exists for this grade in {year.Name}."));

        var klass = new SchoolClass
        {
            Name = dto.Name.Trim(),
            Capacity = dto.Capacity,
            AcademicYearId = dto.AcademicYearId,
            GradeLevelId = dto.GradeLevelId
        };
        await _uow.Repository<SchoolClass>().AddAsync(klass, ct);
        await _uow.SaveChangesAsync(ct);
        return Result<ClassResponse>.Success(await ToResponseAsync(_uow, klass, ct));
    }

    public async Task<Result<ClassResponse>> UpdateAsync(int id, ClassCreateDto dto, CancellationToken ct = default)
    {
        var klass = await _uow.Repository<SchoolClass>().GetByIdAsync(id, ct);
        if (klass is null) return Result<ClassResponse>.Failure(Error.NotFound("Class"));
        if (string.IsNullOrWhiteSpace(dto.Name))
            return Result<ClassResponse>.Failure(Error.Validation("Class name is required."));
        if (dto.Capacity <= 0)
            return Result<ClassResponse>.Failure(Error.Validation("Capacity must be greater than zero."));
        var enrolled = await _uow.Repository<StudentEnrollment>()
            .CountAsync(e => e.ClassId == id && e.Status == EnrollmentStatus.Active, ct);
        if (dto.Capacity < enrolled)
            return Result<ClassResponse>.Failure(Error.Conflict(
                $"Capacity cannot be below the {enrolled} students currently enrolled."));
        if (await _uow.Repository<SchoolClass>().AnyAsync(c =>
                c.Name == dto.Name.Trim() && c.GradeLevelId == dto.GradeLevelId &&
                c.AcademicYearId == dto.AcademicYearId && c.Id != id, ct))
            return Result<ClassResponse>.Failure(Error.Conflict(
                $"Class '{dto.Name.Trim()}' already exists for this grade in this academic year."));
        klass.Name = dto.Name.Trim();
        klass.Capacity = dto.Capacity;
        klass.AcademicYearId = dto.AcademicYearId;
        klass.GradeLevelId = dto.GradeLevelId;
        _uow.Repository<SchoolClass>().Update(klass);
        await _uow.SaveChangesAsync(ct);
        return Result<ClassResponse>.Success(await ToResponseAsync(_uow, klass, ct));
    }

    public async Task<Result<ClassResponse>> SetActiveAsync(int id, bool isActive, CancellationToken ct = default)
    {
        var klass = await _uow.Repository<SchoolClass>().GetByIdAsync(id, ct);
        if (klass is null) return Result<ClassResponse>.Failure(Error.NotFound("Class"));
        klass.IsActive = isActive;
        _uow.Repository<SchoolClass>().Update(klass);
        await _uow.SaveChangesAsync(ct);
        return Result<ClassResponse>.Success(await ToResponseAsync(_uow, klass, ct));
    }

    public async Task<Result<List<StudentResponse>>> GetStudentsAsync(int classId, CancellationToken ct = default)
    {
        var allowed = await Ownership.CanViewClassAsync(_uow, _currentUser, classId, ct);
        if (!allowed.IsSuccess) return Result<List<StudentResponse>>.Failure(allowed.Error!);
        var klass = await _uow.Repository<SchoolClass>().GetByIdAsync(classId, ct);
        if (klass is null) return Result<List<StudentResponse>>.Failure(Error.NotFound("Class"));
        var enrollments = await _uow.Repository<StudentEnrollment>()
            .FindAsync(e => e.ClassId == classId && e.Status == EnrollmentStatus.Active, ct);
        var result = new List<StudentResponse>();
        foreach (var e in enrollments)
        {
            var student = await _uow.Repository<Student>().GetByIdAsync(e.StudentId, ct);
            if (student is not null) result.Add(await StudentService.ToResponseAsync(_uow, student, ct));
        }
        return Result<List<StudentResponse>>.Success(result.OrderBy(s => s.FullName).ToList());
    }
}

public sealed class EnrollmentService : IEnrollmentService
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public EnrollmentService(IUnitOfWork uow, ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    internal static async Task<EnrollmentResponse> ToResponseAsync(IUnitOfWork uow, StudentEnrollment e, CancellationToken ct)
    {
        var student = await uow.Repository<Student>().GetByIdAsync(e.StudentId, ct);
        var klass = await uow.Repository<SchoolClass>().GetByIdAsync(e.ClassId, ct);
        return new EnrollmentResponse
        {
            Id = e.Id,
            StudentId = e.StudentId,
            StudentName = student?.FullName ?? string.Empty,
            ClassId = e.ClassId,
            ClassName = klass?.Name ?? string.Empty,
            AcademicYearId = e.AcademicYearId,
            EnrollmentDate = e.EnrollmentDate,
            Status = e.Status.ToString()
        };
    }

    public async Task<Result<List<EnrollmentResponse>>> GetAllAsync(int? classId = null, int? studentId = null, CancellationToken ct = default)
    {
        // Role scoping: Admin/Affairs see all; Teacher sees enrollments in
        // assigned classes; Student sees own enrollments; Parent sees children's.
        var visibleIds = await Ownership.VisibleEnrollmentIdsAsync(_uow, _currentUser, ct);
        var all = await _uow.Repository<StudentEnrollment>().GetAllAsync(ct);
        var filtered = all.Where(e =>
            (visibleIds is null || visibleIds.Contains(e.Id)) &&
            (classId is null || e.ClassId == classId.Value) &&
            (studentId is null || e.StudentId == studentId.Value)).ToList();
        var result = new List<EnrollmentResponse>();
        foreach (var e in filtered) result.Add(await ToResponseAsync(_uow, e, ct));
        return Result<List<EnrollmentResponse>>.Success(result);
    }

    public async Task<Result<EnrollmentResponse>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var enrollment = await _uow.Repository<StudentEnrollment>().GetByIdAsync(id, ct);
        if (enrollment is null) return Result<EnrollmentResponse>.Failure(Error.NotFound("Enrollment"));
        var allowed = await Ownership.CanViewStudentAsync(_uow, _currentUser, enrollment.StudentId, ct);
        if (!allowed.IsSuccess) return Result<EnrollmentResponse>.Failure(allowed.Error!);
        return Result<EnrollmentResponse>.Success(await ToResponseAsync(_uow, enrollment, ct));
    }

    public async Task<Result<EnrollmentResponse>> EnrollAsync(EnrollmentCreateDto dto, CancellationToken ct = default)
    {
        var student = await _uow.Repository<Student>().GetByIdAsync(dto.StudentId, ct);
        if (student is null) return Result<EnrollmentResponse>.Failure(Error.NotFound("Student"));
        if (!student.IsActive) return Result<EnrollmentResponse>.Failure(Error.Conflict("Cannot enroll a disabled student."));
        var klass = await _uow.Repository<SchoolClass>().GetByIdAsync(dto.ClassId, ct);
        if (klass is null) return Result<EnrollmentResponse>.Failure(Error.NotFound("Class"));
        if (!klass.IsActive) return Result<EnrollmentResponse>.Failure(Error.Conflict("Cannot enroll into a disabled class."));
        var year = await _uow.Repository<AcademicYear>().GetByIdAsync(dto.AcademicYearId, ct);
        if (year is null) return Result<EnrollmentResponse>.Failure(Error.NotFound("Academic year"));
        if (klass.AcademicYearId != dto.AcademicYearId)
            return Result<EnrollmentResponse>.Failure(Error.Validation("The class belongs to a different academic year than the enrollment year."));
        if (year.Status == AcademicYearStatus.Cancelled)
            return Result<EnrollmentResponse>.Failure(Error.Conflict("A cancelled year does not accept new enrollments."));
        if (year.Status == AcademicYearStatus.Completed)
            return Result<EnrollmentResponse>.Failure(Error.Conflict("A completed year is closed to new enrollments."));
        if (await _uow.Repository<StudentEnrollment>().AnyAsync(e =>
                e.StudentId == dto.StudentId && e.AcademicYearId == dto.AcademicYearId && e.Status == EnrollmentStatus.Active, ct))
            return Result<EnrollmentResponse>.Failure(Error.Conflict(
                "The student already has an active enrollment in this academic year."));
        var enrolledCount = await _uow.Repository<StudentEnrollment>()
            .CountAsync(e => e.ClassId == dto.ClassId && e.Status == EnrollmentStatus.Active, ct);
        if (enrolledCount >= klass.Capacity)
            return Result<EnrollmentResponse>.Failure(Error.Conflict(
                $"Class '{klass.Name}' is full (capacity {klass.Capacity})."));

        var enrollment = new StudentEnrollment
        {
            StudentId = dto.StudentId,
            ClassId = dto.ClassId,
            AcademicYearId = dto.AcademicYearId,
            EnrollmentDate = DateTime.UtcNow,
            Status = EnrollmentStatus.Active
        };
        await _uow.Repository<StudentEnrollment>().AddAsync(enrollment, ct);
        await _uow.SaveChangesAsync(ct);
        return Result<EnrollmentResponse>.Success(await ToResponseAsync(_uow, enrollment, ct));
    }

    public async Task<Result<EnrollmentResponse>> TransferAsync(int enrollmentId, TransferDto dto, CancellationToken ct = default)
    {
        var old = await _uow.Repository<StudentEnrollment>().GetByIdAsync(enrollmentId, ct);
        if (old is null) return Result<EnrollmentResponse>.Failure(Error.NotFound("Enrollment"));
        if (old.Status != EnrollmentStatus.Active)
            return Result<EnrollmentResponse>.Failure(Error.Conflict("Only an active enrollment can be transferred."));
        var newClass = await _uow.Repository<SchoolClass>().GetByIdAsync(dto.NewClassId, ct);
        if (newClass is null) return Result<EnrollmentResponse>.Failure(Error.NotFound("Class"));
        if (!newClass.IsActive) return Result<EnrollmentResponse>.Failure(Error.Conflict("Cannot transfer into a disabled class."));
        if (newClass.AcademicYearId != old.AcademicYearId)
            return Result<EnrollmentResponse>.Failure(Error.Validation("Transfer must stay within the same academic year."));
        if (dto.NewClassId == old.ClassId)
            return Result<EnrollmentResponse>.Failure(Error.Validation("Student is already in this class."));
        var enrolledCount = await _uow.Repository<StudentEnrollment>()
            .CountAsync(e => e.ClassId == dto.NewClassId && e.Status == EnrollmentStatus.Active, ct);
        if (enrolledCount >= newClass.Capacity)
            return Result<EnrollmentResponse>.Failure(Error.Conflict($"Class '{newClass.Name}' is full (capacity {newClass.Capacity})."));

        // History is preserved: the old row becomes Transferred, a new Active row opens.
        old.Status = EnrollmentStatus.Transferred;
        _uow.Repository<StudentEnrollment>().Update(old);
        var next = new StudentEnrollment
        {
            StudentId = old.StudentId,
            ClassId = dto.NewClassId,
            AcademicYearId = old.AcademicYearId,
            EnrollmentDate = DateTime.UtcNow,
            Status = EnrollmentStatus.Active
        };
        await _uow.Repository<StudentEnrollment>().AddAsync(next, ct);
        await _uow.SaveChangesAsync(ct);
        return Result<EnrollmentResponse>.Success(await ToResponseAsync(_uow, next, ct));
    }

    public async Task<Result<EnrollmentResponse>> WithdrawAsync(int enrollmentId, CancellationToken ct = default)
    {
        var enrollment = await _uow.Repository<StudentEnrollment>().GetByIdAsync(enrollmentId, ct);
        if (enrollment is null) return Result<EnrollmentResponse>.Failure(Error.NotFound("Enrollment"));
        if (enrollment.Status != EnrollmentStatus.Active)
            return Result<EnrollmentResponse>.Failure(Error.Conflict("Only an active enrollment can be withdrawn."));
        enrollment.Status = EnrollmentStatus.Withdrawn;
        _uow.Repository<StudentEnrollment>().Update(enrollment);
        await _uow.SaveChangesAsync(ct);
        return Result<EnrollmentResponse>.Success(await ToResponseAsync(_uow, enrollment, ct));
    }
}

public sealed class AssignmentService : IAssignmentService
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public AssignmentService(IUnitOfWork uow, ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    internal static async Task<AssignmentResponse> ToResponseAsync(IUnitOfWork uow, TeachingAssignment a, CancellationToken ct)
    {
        var teacher = await uow.Repository<Teacher>().GetByIdAsync(a.TeacherId, ct);
        var klass = await uow.Repository<SchoolClass>().GetByIdAsync(a.ClassId, ct);
        var gs = await uow.Repository<GradeSubject>().GetByIdAsync(a.GradeSubjectId, ct);
        string subjectName = string.Empty;
        if (gs is not null)
        {
            var subject = await uow.Repository<Subject>().GetByIdAsync(gs.SubjectId, ct);
            subjectName = subject?.Name ?? string.Empty;
        }
        return new AssignmentResponse
        {
            Id = a.Id,
            TeacherId = a.TeacherId,
            TeacherName = teacher?.FullName ?? string.Empty,
            ClassId = a.ClassId,
            ClassName = klass?.Name ?? string.Empty,
            GradeSubjectId = a.GradeSubjectId,
            SubjectName = subjectName,
            AssignedDate = a.AssignedDate,
            EndDate = a.EndDate,
            IsActive = a.IsActive
        };
    }

    public async Task<Result<List<AssignmentResponse>>> GetAllAsync(int? teacherId = null, int? classId = null, CancellationToken ct = default)
    {
        // Teaching assignments are only visible to Admins and the assigned
        // teacher: Affairs has no access to them (per the spec), and Students
        // and Parents meet their teachers through the timetable, not here.
        if (_currentUser.IsAffairs || _currentUser.IsStudent || _currentUser.IsParent)
            return Result<List<AssignmentResponse>>.Failure(Error.Forbidden("Teaching assignments are only visible to Admins and the assigned teacher."));
        if (_currentUser.IsTeacher)
        {
            if (_currentUser.LinkedTeacherId is null)
                return Result<List<AssignmentResponse>>.Success(new List<AssignmentResponse>());
            teacherId = _currentUser.LinkedTeacherId.Value;
        }
        var all = await _uow.Repository<TeachingAssignment>().GetAllAsync(ct);
        var filtered = all.Where(a =>
            (teacherId is null || a.TeacherId == teacherId.Value) &&
            (classId is null || a.ClassId == classId.Value)).ToList();
        var result = new List<AssignmentResponse>();
        foreach (var a in filtered) result.Add(await ToResponseAsync(_uow, a, ct));
        return Result<List<AssignmentResponse>>.Success(result);
    }

    public async Task<Result<AssignmentResponse>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var assignment = await _uow.Repository<TeachingAssignment>().GetByIdAsync(id, ct);
        if (assignment is null)
            return Result<AssignmentResponse>.Failure(Error.NotFound("Teaching assignment"));
        if (_currentUser.IsAffairs || _currentUser.IsStudent || _currentUser.IsParent)
            return Result<AssignmentResponse>.Failure(Error.Forbidden("Teaching assignments are only visible to Admins and the assigned teacher."));
        if (_currentUser.IsTeacher && _currentUser.LinkedTeacherId != assignment.TeacherId)
            return Result<AssignmentResponse>.Failure(Error.Forbidden("Teachers can only view their own assignments."));
        return Result<AssignmentResponse>.Success(await ToResponseAsync(_uow, assignment, ct));
    }

    public async Task<Result<AssignmentResponse>> CreateAsync(AssignmentCreateDto dto, CancellationToken ct = default)
    {
        var teacher = await _uow.Repository<Teacher>().GetByIdAsync(dto.TeacherId, ct);
        if (teacher is null) return Result<AssignmentResponse>.Failure(Error.NotFound("Teacher"));
        if (!teacher.IsActive) return Result<AssignmentResponse>.Failure(Error.Conflict("Cannot assign a disabled teacher."));
        var klass = await _uow.Repository<SchoolClass>().GetByIdAsync(dto.ClassId, ct);
        if (klass is null) return Result<AssignmentResponse>.Failure(Error.NotFound("Class"));
        if (!klass.IsActive) return Result<AssignmentResponse>.Failure(Error.Conflict("Cannot assign a teacher to a disabled class."));
        var gs = await _uow.Repository<GradeSubject>().GetByIdAsync(dto.GradeSubjectId, ct);
        if (gs is null) return Result<AssignmentResponse>.Failure(Error.NotFound("Grade subject"));
        // The subject must be allocated to this class's grade AND year.
        if (gs.GradeLevelId != klass.GradeLevelId || gs.AcademicYearId != klass.AcademicYearId)
            return Result<AssignmentResponse>.Failure(Error.Validation(
                "This subject is not allocated to the class's grade level in the class's academic year."));
        if (await _uow.Repository<TeachingAssignment>().AnyAsync(a =>
                a.TeacherId == dto.TeacherId && a.ClassId == dto.ClassId &&
                a.GradeSubjectId == dto.GradeSubjectId && a.IsActive, ct))
            return Result<AssignmentResponse>.Failure(Error.Conflict(
                "This teacher already has an active assignment for this subject in this class."));

        var assignment = new TeachingAssignment
        {
            TeacherId = dto.TeacherId,
            ClassId = dto.ClassId,
            GradeSubjectId = dto.GradeSubjectId,
            AssignedDate = DateTime.UtcNow,
            IsActive = true
        };
        await _uow.Repository<TeachingAssignment>().AddAsync(assignment, ct);
        await _uow.SaveChangesAsync(ct);
        return Result<AssignmentResponse>.Success(await ToResponseAsync(_uow, assignment, ct));
    }

    public async Task<Result<AssignmentResponse>> EndAsync(int id, CancellationToken ct = default)
    {
        var assignment = await _uow.Repository<TeachingAssignment>().GetByIdAsync(id, ct);
        if (assignment is null) return Result<AssignmentResponse>.Failure(Error.NotFound("Teaching assignment"));
        if (!assignment.IsActive)
            return Result<AssignmentResponse>.Failure(Error.Conflict("Assignment is already ended."));
        assignment.IsActive = false;
        assignment.EndDate = DateTime.UtcNow.Date;
        _uow.Repository<TeachingAssignment>().Update(assignment);
        await _uow.SaveChangesAsync(ct);
        return Result<AssignmentResponse>.Success(await ToResponseAsync(_uow, assignment, ct));
    }
}
