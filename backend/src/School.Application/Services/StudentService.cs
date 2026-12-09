using School.Application.Common;
using School.Application.DTOs;
using School.Application.Interfaces;
using School.Domain;
using School.Domain.Entities;

namespace School.Application.Services;

public sealed class StudentService : IStudentService
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public StudentService(IUnitOfWork uow, ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    internal static async Task<StudentResponse> ToResponseAsync(IUnitOfWork uow, Student s, CancellationToken ct)
    {
        string? className = null;
        var enrollment = await uow.Repository<StudentEnrollment>()
            .FirstOrDefaultAsync(e => e.StudentId == s.Id && e.Status == EnrollmentStatus.Active, ct);
        if (enrollment is not null)
        {
            var klass = await uow.Repository<SchoolClass>().GetByIdAsync(enrollment.ClassId, ct);
            className = klass?.Name;
        }
        return new StudentResponse
        {
            Id = s.Id,
            FullName = s.FullName,
            DateOfBirth = s.DateOfBirth,
            Gender = s.Gender.ToString(),
            Address = s.Address,
            PhoneNumber = s.PhoneNumber,
            IsActive = s.IsActive,
            CurrentClassName = className
        };
    }

    private static Result Validate(StudentCreateDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.FullName))
            return Result.Failure(Error.Validation("Student full name is required."));
        if (dto.DateOfBirth == default)
            return Result.Failure(Error.Validation("Date of birth is required."));
        if (dto.DateOfBirth.Date >= DateTime.UtcNow.Date)
            return Result.Failure(Error.Validation("Date of birth must be in the past."));
        if (!Enum.TryParse<Gender>(dto.Gender, true, out _))
            return Result.Failure(Error.Validation("Gender must be Male or Female."));
        return Result.Success();
    }

    public async Task<Result<PagedResult<StudentResponse>>> GetPagedAsync(int page = 1, int pageSize = 20, CancellationToken ct = default)
    {
        if (page < 1) page = 1;
        if (pageSize < 1 || pageSize > 100) pageSize = 20;
        var all = await _uow.Repository<Student>().GetAllAsync(ct);
        var ordered = all.OrderBy(s => s.FullName).ToList();
        var pageItems = ordered.Skip((page - 1) * pageSize).Take(pageSize).ToList();
        var responses = new List<StudentResponse>();
        foreach (var s in pageItems) responses.Add(await ToResponseAsync(_uow, s, ct));
        return Result<PagedResult<StudentResponse>>.Success(
            PagedResult<StudentResponse>.Create(responses, ordered.Count, page, pageSize));
    }

    public async Task<Result<List<StudentResponse>>> GetAllAsync(CancellationToken ct = default)
    {
        var all = await _uow.Repository<Student>().GetAllAsync(ct);
        var result = new List<StudentResponse>();
        foreach (var s in all.OrderBy(s => s.FullName)) result.Add(await ToResponseAsync(_uow, s, ct));
        return Result<List<StudentResponse>>.Success(result);
    }

    public async Task<Result<StudentResponse>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var allowed = await Ownership.CanViewStudentAsync(_uow, _currentUser, id, ct);
        if (!allowed.IsSuccess) return Result<StudentResponse>.Failure(allowed.Error!);
        var student = await _uow.Repository<Student>().GetByIdAsync(id, ct);
        return student is null
            ? Result<StudentResponse>.Failure(Error.NotFound("Student"))
            : Result<StudentResponse>.Success(await ToResponseAsync(_uow, student, ct));
    }

    public async Task<Result<StudentResponse>> CreateAsync(StudentCreateDto dto, CancellationToken ct = default)
    {
        var valid = Validate(dto);
        if (!valid.IsSuccess) return Result<StudentResponse>.Failure(valid.Error!);
        var student = new Student
        {
            FullName = dto.FullName.Trim(),
            DateOfBirth = dto.DateOfBirth,
            Gender = Enum.Parse<Gender>(dto.Gender, true),
            Address = dto.Address.Trim(),
            PhoneNumber = dto.PhoneNumber.Trim()
        };
        await _uow.Repository<Student>().AddAsync(student, ct);
        await _uow.SaveChangesAsync(ct);
        return Result<StudentResponse>.Success(await ToResponseAsync(_uow, student, ct));
    }

    public async Task<Result<StudentResponse>> UpdateAsync(int id, StudentUpdateDto dto, CancellationToken ct = default)
    {
        var student = await _uow.Repository<Student>().GetByIdAsync(id, ct);
        if (student is null) return Result<StudentResponse>.Failure(Error.NotFound("Student"));
        var valid = Validate(new StudentCreateDto
        {
            FullName = dto.FullName,
            DateOfBirth = dto.DateOfBirth,
            Gender = dto.Gender,
            Address = dto.Address,
            PhoneNumber = dto.PhoneNumber
        });
        if (!valid.IsSuccess) return Result<StudentResponse>.Failure(valid.Error!);
        student.FullName = dto.FullName.Trim();
        student.DateOfBirth = dto.DateOfBirth;
        student.Gender = Enum.Parse<Gender>(dto.Gender, true);
        student.Address = dto.Address.Trim();
        student.PhoneNumber = dto.PhoneNumber.Trim();
        student.IsActive = dto.IsActive;
        _uow.Repository<Student>().Update(student);
        await _uow.SaveChangesAsync(ct);
        return Result<StudentResponse>.Success(await ToResponseAsync(_uow, student, ct));
    }

    public async Task<Result<StudentResponse>> SetActiveAsync(int id, bool isActive, CancellationToken ct = default)
    {
        var student = await _uow.Repository<Student>().GetByIdAsync(id, ct);
        if (student is null) return Result<StudentResponse>.Failure(Error.NotFound("Student"));
        // Deactivating a student never deletes history: enrollments, grades
        // and attendance rows stay exactly as they were.
        student.IsActive = isActive;
        _uow.Repository<Student>().Update(student);
        await _uow.SaveChangesAsync(ct);
        return Result<StudentResponse>.Success(await ToResponseAsync(_uow, student, ct));
    }
}

public sealed class ParentService : IParentService
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public ParentService(IUnitOfWork uow, ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    private async Task<ParentResponse> ToResponseAsync(Parent p, CancellationToken ct)
    {
        var links = await _uow.Repository<StudentParent>().FindAsync(sp => sp.ParentId == p.Id, ct);
        var names = new List<string>();
        foreach (var link in links)
        {
            var child = await _uow.Repository<Student>().GetByIdAsync(link.StudentId, ct);
            if (child is not null) names.Add(child.FullName);
        }
        return new ParentResponse
        {
            Id = p.Id,
            FullName = p.FullName,
            PhoneNumber = p.PhoneNumber,
            Email = p.Email,
            Address = p.Address,
            IsActive = p.IsActive,
            ChildrenNames = names
        };
    }

    public async Task<Result<List<ParentResponse>>> GetAllAsync(CancellationToken ct = default)
    {
        var all = await _uow.Repository<Parent>().GetAllAsync(ct);
        var result = new List<ParentResponse>();
        foreach (var p in all.OrderBy(p => p.FullName)) result.Add(await ToResponseAsync(p, ct));
        return Result<List<ParentResponse>>.Success(result);
    }

    public async Task<Result<ParentResponse>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        if (_currentUser.IsParent && _currentUser.LinkedParentId != id)
            return Result<ParentResponse>.Failure(Error.Forbidden("Parents can only view their own profile."));
        var parent = await _uow.Repository<Parent>().GetByIdAsync(id, ct);
        return parent is null
            ? Result<ParentResponse>.Failure(Error.NotFound("Parent"))
            : Result<ParentResponse>.Success(await ToResponseAsync(parent, ct));
    }

    public async Task<Result<ParentResponse>> CreateAsync(ParentCreateDto dto, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dto.FullName))
            return Result<ParentResponse>.Failure(Error.Validation("Parent full name is required."));
        if (string.IsNullOrWhiteSpace(dto.PhoneNumber))
            return Result<ParentResponse>.Failure(Error.Validation("Parent phone number is required."));
        var parent = new Parent
        {
            FullName = dto.FullName.Trim(),
            PhoneNumber = dto.PhoneNumber.Trim(),
            Email = dto.Email.Trim(),
            Address = dto.Address.Trim()
        };
        await _uow.Repository<Parent>().AddAsync(parent, ct);
        await _uow.SaveChangesAsync(ct);
        return Result<ParentResponse>.Success(await ToResponseAsync(parent, ct));
    }

    public async Task<Result<ParentResponse>> UpdateAsync(int id, ParentCreateDto dto, CancellationToken ct = default)
    {
        var parent = await _uow.Repository<Parent>().GetByIdAsync(id, ct);
        if (parent is null) return Result<ParentResponse>.Failure(Error.NotFound("Parent"));
        if (string.IsNullOrWhiteSpace(dto.FullName))
            return Result<ParentResponse>.Failure(Error.Validation("Parent full name is required."));
        parent.FullName = dto.FullName.Trim();
        parent.PhoneNumber = dto.PhoneNumber.Trim();
        parent.Email = dto.Email.Trim();
        parent.Address = dto.Address.Trim();
        _uow.Repository<Parent>().Update(parent);
        await _uow.SaveChangesAsync(ct);
        return Result<ParentResponse>.Success(await ToResponseAsync(parent, ct));
    }

    public async Task<Result> LinkToStudentAsync(LinkParentDto dto, CancellationToken ct = default)
    {
        var student = await _uow.Repository<Student>().GetByIdAsync(dto.StudentId, ct);
        if (student is null) return Result.Failure(Error.NotFound("Student"));
        var parent = await _uow.Repository<Parent>().GetByIdAsync(dto.ParentId, ct);
        if (parent is null) return Result.Failure(Error.NotFound("Parent"));
        if (await _uow.Repository<StudentParent>().AnyAsync(
                sp => sp.StudentId == dto.StudentId && sp.ParentId == dto.ParentId, ct))
            return Result.Failure(Error.Conflict("This parent is already linked to this student."));
        var link = new StudentParent
        {
            StudentId = dto.StudentId,
            ParentId = dto.ParentId,
            RelationshipType = string.IsNullOrWhiteSpace(dto.RelationshipType) ? "Parent" : dto.RelationshipType.Trim(),
            IsPrimaryContact = dto.IsPrimaryContact,
            CanReceiveNotifications = dto.CanReceiveNotifications
        };
        await _uow.Repository<StudentParent>().AddAsync(link, ct);
        await _uow.SaveChangesAsync(ct);
        return Result.Success();
    }

    public async Task<Result> UnlinkFromStudentAsync(int studentId, int parentId, CancellationToken ct = default)
    {
        var link = await _uow.Repository<StudentParent>()
            .FirstOrDefaultAsync(sp => sp.StudentId == studentId && sp.ParentId == parentId, ct);
        if (link is null) return Result.Failure(Error.NotFound("Parent link"));
        _uow.Repository<StudentParent>().Remove(link);
        await _uow.SaveChangesAsync(ct);
        return Result.Success();
    }

    public async Task<Result<List<StudentResponse>>> GetChildrenAsync(int parentId, CancellationToken ct = default)
    {
        if (_currentUser.IsParent && _currentUser.LinkedParentId != parentId)
            return Result<List<StudentResponse>>.Failure(Error.Forbidden("Parents can only view their own children."));
        var parent = await _uow.Repository<Parent>().GetByIdAsync(parentId, ct);
        if (parent is null) return Result<List<StudentResponse>>.Failure(Error.NotFound("Parent"));
        var links = await _uow.Repository<StudentParent>().FindAsync(sp => sp.ParentId == parentId, ct);
        var result = new List<StudentResponse>();
        foreach (var link in links)
        {
            var child = await _uow.Repository<Student>().GetByIdAsync(link.StudentId, ct);
            if (child is not null) result.Add(await StudentService.ToResponseAsync(_uow, child, ct));
        }
        return Result<List<StudentResponse>>.Success(result);
    }
}

public sealed class TeacherService : ITeacherService
{
    private readonly IUnitOfWork _uow;
    public TeacherService(IUnitOfWork uow) => _uow = uow;

    private static TeacherResponse ToResponse(Teacher t) => new()
    {
        Id = t.Id,
        FullName = t.FullName,
        Address = t.Address,
        PhoneNumber = t.PhoneNumber,
        HireDate = t.HireDate,
        IsActive = t.IsActive
    };

    public async Task<Result<List<TeacherResponse>>> GetAllAsync(CancellationToken ct = default)
    {
        var all = await _uow.Repository<Teacher>().GetAllAsync(ct);
        return Result<List<TeacherResponse>>.Success(all.OrderBy(t => t.FullName).Select(ToResponse).ToList());
    }

    public async Task<Result<TeacherResponse>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var teacher = await _uow.Repository<Teacher>().GetByIdAsync(id, ct);
        return teacher is null
            ? Result<TeacherResponse>.Failure(Error.NotFound("Teacher"))
            : Result<TeacherResponse>.Success(ToResponse(teacher));
    }

    public async Task<Result<TeacherResponse>> CreateAsync(TeacherCreateDto dto, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dto.FullName))
            return Result<TeacherResponse>.Failure(Error.Validation("Teacher full name is required."));
        if (string.IsNullOrWhiteSpace(dto.PhoneNumber))
            return Result<TeacherResponse>.Failure(Error.Validation("Teacher phone number is required."));
        if (await _uow.Repository<Teacher>().AnyAsync(t => t.PhoneNumber == dto.PhoneNumber.Trim(), ct))
            return Result<TeacherResponse>.Failure(Error.Conflict($"Phone number '{dto.PhoneNumber.Trim()}' is already used by another teacher."));
        var teacher = new Teacher
        {
            FullName = dto.FullName.Trim(),
            Address = dto.Address.Trim(),
            PhoneNumber = dto.PhoneNumber.Trim(),
            HireDate = dto.HireDate
        };
        await _uow.Repository<Teacher>().AddAsync(teacher, ct);
        await _uow.SaveChangesAsync(ct);
        return Result<TeacherResponse>.Success(ToResponse(teacher));
    }

    public async Task<Result<TeacherResponse>> UpdateAsync(int id, TeacherUpdateDto dto, CancellationToken ct = default)
    {
        var teacher = await _uow.Repository<Teacher>().GetByIdAsync(id, ct);
        if (teacher is null) return Result<TeacherResponse>.Failure(Error.NotFound("Teacher"));
        if (string.IsNullOrWhiteSpace(dto.FullName))
            return Result<TeacherResponse>.Failure(Error.Validation("Teacher full name is required."));
        if (await _uow.Repository<Teacher>().AnyAsync(t => t.PhoneNumber == dto.PhoneNumber.Trim() && t.Id != id, ct))
            return Result<TeacherResponse>.Failure(Error.Conflict($"Phone number '{dto.PhoneNumber.Trim()}' is already used by another teacher."));
        teacher.FullName = dto.FullName.Trim();
        teacher.Address = dto.Address.Trim();
        teacher.PhoneNumber = dto.PhoneNumber.Trim();
        teacher.HireDate = dto.HireDate;
        teacher.IsActive = dto.IsActive;
        _uow.Repository<Teacher>().Update(teacher);
        await _uow.SaveChangesAsync(ct);
        return Result<TeacherResponse>.Success(ToResponse(teacher));
    }

    public async Task<Result<TeacherResponse>> DeactivateAsync(int id, CancellationToken ct = default)
    {
        var teacher = await _uow.Repository<Teacher>().GetByIdAsync(id, ct);
        if (teacher is null) return Result<TeacherResponse>.Failure(Error.NotFound("Teacher"));
        teacher.IsActive = false;
        _uow.Repository<Teacher>().Update(teacher);
        // End active assignments (history is kept: rows stay, with EndDate set).
        var active = await _uow.Repository<TeachingAssignment>()
            .FindAsync(a => a.TeacherId == id && a.IsActive, ct);
        foreach (var assignment in active)
        {
            assignment.IsActive = false;
            assignment.EndDate = DateTime.UtcNow.Date;
            _uow.Repository<TeachingAssignment>().Update(assignment);
        }
        await _uow.SaveChangesAsync(ct);
        return Result<TeacherResponse>.Success(ToResponse(teacher));
    }
}
