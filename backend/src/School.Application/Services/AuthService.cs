using System.Security.Cryptography;
using School.Application.Common;
using School.Application.DTOs;
using School.Application.Interfaces;
using School.Domain;
using School.Domain.Entities;

namespace School.Application.Services;

public sealed class AuthService : IAuthService
{
    private readonly IUnitOfWork _uow;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IJwtTokenService _jwtTokenService;
    private readonly ICurrentUserService _currentUser;

    public AuthService(
        IUnitOfWork uow,
        IPasswordHasher passwordHasher,
        IJwtTokenService jwtTokenService,
        ICurrentUserService currentUser)
    {
        _uow = uow;
        _passwordHasher = passwordHasher;
        _jwtTokenService = jwtTokenService;
        _currentUser = currentUser;
    }

    private static UserResponse ToResponse(AppUser u) => new()
    {
        Id = u.Id,
        FullName = u.FullName,
        Email = u.Email,
        Role = u.Role.ToString(),
        LinkedStudentId = u.LinkedStudentId,
        LinkedTeacherId = u.LinkedTeacherId,
        LinkedParentId = u.LinkedParentId,
        IsActive = u.IsActive
    };

    private static AffairsPermissionsDto ToPermissionsDto(int userId, AffairsPermissions p) => new()
    {
        UserId = userId,
        CanCreateStudentAccount = p.CanCreateStudentAccount,
        CanCreateTeacherAccount = p.CanCreateTeacherAccount,
        CanCreateParentAccount = p.CanCreateParentAccount,
        CanCreateAffairsAccount = p.CanCreateAffairsAccount,
        CanResetPassword = p.CanResetPassword,
        CanActivateDeactivate = p.CanActivateDeactivate,
        CanAddGrades = p.CanAddGrades,
        CanEditStudents = p.CanEditStudents,
        CanDeleteStudents = p.CanDeleteStudents,
        CanDeleteAccounts = p.CanDeleteAccounts
    };

    /// <summary>12-character temporary password: lower + upper + digit + symbol, shuffled.</summary>
    private static string GenerateTempPassword()
    {
        const string lower = "abcdefghjkmnpqrstuvwxyz";
        const string upper = "ABCDEFGHJKMNPQRSTUVWXYZ";
        const string digits = "23456789";
        const string symbols = "!@#$%";
        var all = lower + upper + digits + symbols;
        var chars = new char[12];
        chars[0] = lower[RandomNumberGenerator.GetInt32(lower.Length)];
        chars[1] = upper[RandomNumberGenerator.GetInt32(upper.Length)];
        chars[2] = digits[RandomNumberGenerator.GetInt32(digits.Length)];
        chars[3] = symbols[RandomNumberGenerator.GetInt32(symbols.Length)];
        for (var i = 4; i < chars.Length; i++)
            chars[i] = all[RandomNumberGenerator.GetInt32(all.Length)];
        for (var i = chars.Length - 1; i > 0; i--)
        {
            var j = RandomNumberGenerator.GetInt32(i + 1);
            (chars[i], chars[j]) = (chars[j], chars[i]);
        }
        return new string(chars);
    }

    public async Task<Result<LoginResponse>> LoginAsync(LoginRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Password))
            return Result<LoginResponse>.Failure(Error.Validation("Email and password are required."));
        var user = await _uow.Repository<AppUser>()
            .FirstOrDefaultAsync(u => u.Email == request.Email.Trim().ToLowerInvariant(), ct);
        if (user is null || !_passwordHasher.Verify(request.Password, user.PasswordHash))
            return Result<LoginResponse>.Failure(Error.Unauthorized("Invalid email or password."));
        // Deactivated accounts cannot log in, even with the right password.
        if (!user.IsActive)
            return Result<LoginResponse>.Failure(Error.Unauthorized("This account is disabled."));
        return Result<LoginResponse>.Success(new LoginResponse
        {
            Token = _jwtTokenService.GenerateToken(user),
            Role = user.Role.ToString(),
            FullName = user.FullName,
            Email = user.Email,
            LinkedStudentId = user.LinkedStudentId,
            LinkedTeacherId = user.LinkedTeacherId,
            LinkedParentId = user.LinkedParentId
        });
    }

    /// <summary>
    /// POST /api/auth/register. Admin can create any role. Affairs can only
    /// create Student/Teacher/Parent accounts and only when the matching
    /// CanCreate* flag is granted; Admin and Affairs accounts are Admin-only.
    /// Creates the AppUser and its linked person record in one call; when the
    /// password is omitted a temporary password is generated and returned once.
    /// There is no public sign-up: the controller requires an Admin/Affairs role.
    /// </summary>
    public async Task<Result<RegisterResponse>> RegisterAsync(RegisterRequest request, CancellationToken ct = default)
    {
        if (!_currentUser.IsAdmin && !_currentUser.IsAffairs)
            return Result<RegisterResponse>.Failure(Error.Forbidden("Only an Admin or Student Affairs can create accounts."));
        if (string.IsNullOrWhiteSpace(request.FullName))
            return Result<RegisterResponse>.Failure(Error.Validation("Full name is required."));
        if (string.IsNullOrWhiteSpace(request.Email) || !request.Email.Contains('@'))
            return Result<RegisterResponse>.Failure(Error.Validation("A valid email is required."));
        if (!string.IsNullOrWhiteSpace(request.Password) && request.Password.Length < 8)
            return Result<RegisterResponse>.Failure(Error.Validation("Password must be at least 8 characters."));
        if (!Enum.TryParse<UserRole>(request.Role, true, out var role))
            return Result<RegisterResponse>.Failure(Error.Validation($"Unknown role '{request.Role}'."));

        // Affairs may only create Student/Teacher/Parent accounts, and only
        // with the matching flag. Admin and Affairs accounts are Admin-only.
        if (_currentUser.IsAffairs)
        {
            if (_currentUser.UserId is null)
                return Result<RegisterResponse>.Failure(Error.Unauthorized("Not signed in."));
            var permissions = await Ownership.GetEffectivePermissionsAsync(_uow, _currentUser.UserId.Value, ct);
            var allowed = role switch
            {
                UserRole.Student => permissions.CanCreateStudentAccount,
                UserRole.Teacher => permissions.CanCreateTeacherAccount,
                UserRole.Parent => permissions.CanCreateParentAccount,
                _ => false
            };
            if (!allowed)
                return Result<RegisterResponse>.Failure(Error.Forbidden(
                    role is UserRole.Admin or UserRole.Affairs or UserRole.Accountant
                        ? "Only an Admin can create Admin, Affairs or Accountant accounts."
                        : $"Student Affairs is not permitted to create {role} accounts."));
        }

        if (await _uow.Repository<AppUser>().AnyAsync(u => u.Email == request.Email.Trim().ToLowerInvariant(), ct))
            return Result<RegisterResponse>.Failure(Error.Validation($"An account with email '{request.Email.Trim()}' already exists."));

        var tempPassword = string.IsNullOrWhiteSpace(request.Password) ? GenerateTempPassword() : null;
        var password = tempPassword ?? request.Password!;

        // Linked profile: use an existing person record when the caller linked
        // one, otherwise create the person record from the request in the same call.
        int? studentId = request.LinkedStudentId;
        int? teacherId = request.LinkedTeacherId;
        int? parentId = request.LinkedParentId;
        if (studentId is not null)
        {
            if (role != UserRole.Student)
                return Result<RegisterResponse>.Failure(Error.Validation("LinkedStudentId is only valid for Student accounts."));
            if (await _uow.Repository<Student>().GetByIdAsync(studentId.Value, ct) is null)
                return Result<RegisterResponse>.Failure(Error.NotFound("Linked student"));
        }
        if (teacherId is not null)
        {
            if (role != UserRole.Teacher)
                return Result<RegisterResponse>.Failure(Error.Validation("LinkedTeacherId is only valid for Teacher accounts."));
            if (await _uow.Repository<Teacher>().GetByIdAsync(teacherId.Value, ct) is null)
                return Result<RegisterResponse>.Failure(Error.NotFound("Linked teacher"));
        }
        if (parentId is not null)
        {
            if (role != UserRole.Parent)
                return Result<RegisterResponse>.Failure(Error.Validation("LinkedParentId is only valid for Parent accounts."));
            if (await _uow.Repository<Parent>().GetByIdAsync(parentId.Value, ct) is null)
                return Result<RegisterResponse>.Failure(Error.NotFound("Linked parent"));
        }

        if (role == UserRole.Student && studentId is null)
        {
            var created = await CreateStudentProfileAsync(request, ct);
            if (!created.IsSuccess) return Result<RegisterResponse>.Failure(created.Error!);
            studentId = created.Data;
        }
        if (role == UserRole.Teacher && teacherId is null)
        {
            var created = await CreateTeacherProfileAsync(request, ct);
            if (!created.IsSuccess) return Result<RegisterResponse>.Failure(created.Error!);
            teacherId = created.Data;
        }
        if (role == UserRole.Parent && parentId is null)
        {
            var created = await CreateParentProfileAsync(request, ct);
            if (!created.IsSuccess) return Result<RegisterResponse>.Failure(created.Error!);
            parentId = created.Data;
        }

        var user = new AppUser
        {
            FullName = request.FullName.Trim(),
            Email = request.Email.Trim().ToLowerInvariant(),
            PasswordHash = _passwordHasher.Hash(password),
            Role = role,
            LinkedStudentId = studentId,
            LinkedTeacherId = teacherId,
            LinkedParentId = parentId
        };
        await _uow.Repository<AppUser>().AddAsync(user, ct);
        await _uow.SaveChangesAsync(ct);
        return Result<RegisterResponse>.Success(new RegisterResponse
        {
            Id = user.Id,
            FullName = user.FullName,
            Email = user.Email,
            Role = user.Role.ToString(),
            LinkedStudentId = user.LinkedStudentId,
            LinkedTeacherId = user.LinkedTeacherId,
            LinkedParentId = user.LinkedParentId,
            TempPassword = tempPassword
        });
    }

    private async Task<Result<int>> CreateStudentProfileAsync(RegisterRequest request, CancellationToken ct)
    {
        if (request.DateOfBirth is null || request.DateOfBirth.Value == default)
            return Result<int>.Failure(Error.Validation("Date of birth is required for student accounts."));
        if (request.DateOfBirth.Value.Date >= DateTime.UtcNow.Date)
            return Result<int>.Failure(Error.Validation("Date of birth must be in the past."));
        if (!string.IsNullOrWhiteSpace(request.Gender) && !Enum.TryParse<Gender>(request.Gender, true, out _))
            return Result<int>.Failure(Error.Validation("Gender must be Male or Female."));
        // Validate the requested enrollment BEFORE creating the student, so a
        // failed enrollment never leaves a half-created account behind.
        SchoolClass? klass = null;
        if (request.ClassId is not null)
        {
            var check = await ValidateEnrollmentTargetAsync(request.ClassId.Value, ct);
            if (!check.IsSuccess) return Result<int>.Failure(check.Error!);
            klass = check.Data;
        }
        var student = new Student
        {
            FullName = request.FullName.Trim(),
            DateOfBirth = request.DateOfBirth.Value,
            Gender = Enum.TryParse<Gender>(request.Gender, true, out var gender) ? gender : Gender.Male,
            Address = string.Empty,
            PhoneNumber = string.Empty
        };
        await _uow.Repository<Student>().AddAsync(student, ct);
        await _uow.SaveChangesAsync(ct);
        if (klass is not null)
        {
            await _uow.Repository<StudentEnrollment>().AddAsync(new StudentEnrollment
            {
                StudentId = student.Id,
                ClassId = klass.Id,
                AcademicYearId = klass.AcademicYearId,
                EnrollmentDate = DateTime.UtcNow,
                Status = EnrollmentStatus.Active
            }, ct);
            await _uow.SaveChangesAsync(ct);
        }
        return Result<int>.Success(student.Id);
    }

    /// <summary>Class must exist, be active, belong to a year that still
    /// accepts enrollments, and have a free seat.</summary>
    private async Task<Result<SchoolClass>> ValidateEnrollmentTargetAsync(int classId, CancellationToken ct)
    {
        var klass = await _uow.Repository<SchoolClass>().GetByIdAsync(classId, ct);
        if (klass is null) return Result<SchoolClass>.Failure(Error.NotFound("Class"));
        if (!klass.IsActive) return Result<SchoolClass>.Failure(Error.Conflict("Cannot enroll into a disabled class."));
        var year = await _uow.Repository<AcademicYear>().GetByIdAsync(klass.AcademicYearId, ct);
        if (year is null) return Result<SchoolClass>.Failure(Error.NotFound("Academic year"));
        if (year.Status == AcademicYearStatus.Cancelled)
            return Result<SchoolClass>.Failure(Error.Conflict("A cancelled year does not accept new enrollments."));
        if (year.Status == AcademicYearStatus.Completed)
            return Result<SchoolClass>.Failure(Error.Conflict("A completed year is closed to new enrollments."));
        var enrolledCount = await _uow.Repository<StudentEnrollment>()
            .CountAsync(e => e.ClassId == classId && e.Status == EnrollmentStatus.Active, ct);
        if (enrolledCount >= klass.Capacity)
            return Result<SchoolClass>.Failure(Error.Conflict($"Class '{klass.Name}' is full (capacity {klass.Capacity})."));
        return Result<SchoolClass>.Success(klass);
    }

    private async Task<Result<int>> CreateTeacherProfileAsync(RegisterRequest request, CancellationToken ct)
    {
        var teacher = new Teacher
        {
            FullName = request.FullName.Trim(),
            // Phone is a unique column, so a placeholder must be unique too.
            // "REG-xxxxxxxx" marks a profile created through account registration;
            // the real phone number is filled in later on the Teachers page.
            Address = string.Empty,
            PhoneNumber = "REG-" + Guid.NewGuid().ToString("N")[..8].ToUpperInvariant(),
            HireDate = DateTime.UtcNow.Date
        };
        await _uow.Repository<Teacher>().AddAsync(teacher, ct);
        await _uow.SaveChangesAsync(ct);
        // Optional subject assignments in the requested class (subject names
        // that do not match an allocated subject for that class are skipped).
        if (request.ClassId is not null && request.Subjects is { Count: > 0 })
        {
            var klass = await _uow.Repository<SchoolClass>().GetByIdAsync(request.ClassId.Value, ct);
            if (klass is not null)
            {
                foreach (var subjectName in request.Subjects.Where(s => !string.IsNullOrWhiteSpace(s)))
                {
                    var subject = await _uow.Repository<Subject>()
                        .FirstOrDefaultAsync(s => s.Name == subjectName.Trim(), ct);
                    if (subject is null) continue;
                    var gs = await _uow.Repository<GradeSubject>().FirstOrDefaultAsync(
                        g => g.SubjectId == subject.Id && g.GradeLevelId == klass.GradeLevelId &&
                             g.AcademicYearId == klass.AcademicYearId, ct);
                    if (gs is null) continue;
                    if (await _uow.Repository<TeachingAssignment>().AnyAsync(a =>
                            a.TeacherId == teacher.Id && a.ClassId == klass.Id &&
                            a.GradeSubjectId == gs.Id && a.IsActive, ct))
                        continue;
                    await _uow.Repository<TeachingAssignment>().AddAsync(new TeachingAssignment
                    {
                        TeacherId = teacher.Id,
                        ClassId = klass.Id,
                        GradeSubjectId = gs.Id,
                        AssignedDate = DateTime.UtcNow,
                        IsActive = true
                    }, ct);
                }
                await _uow.SaveChangesAsync(ct);
            }
        }
        return Result<int>.Success(teacher.Id);
    }

    private async Task<Result<int>> CreateParentProfileAsync(RegisterRequest request, CancellationToken ct)
    {
        var parent = new Parent
        {
            FullName = request.FullName.Trim(),
            PhoneNumber = string.Empty,
            Email = request.Email.Trim().ToLowerInvariant(),
            Address = string.Empty
        };
        await _uow.Repository<Parent>().AddAsync(parent, ct);
        await _uow.SaveChangesAsync(ct);
        if (request.ChildIds is { Count: > 0 })
        {
            foreach (var childId in request.ChildIds.Distinct())
            {
                if (await _uow.Repository<Student>().GetByIdAsync(childId, ct) is null) continue;
                if (await _uow.Repository<StudentParent>().AnyAsync(
                        sp => sp.StudentId == childId && sp.ParentId == parent.Id, ct))
                    continue;
                await _uow.Repository<StudentParent>().AddAsync(new StudentParent
                {
                    StudentId = childId,
                    ParentId = parent.Id,
                    RelationshipType = "Parent",
                    IsPrimaryContact = false,
                    CanReceiveNotifications = true
                }, ct);
            }
            await _uow.SaveChangesAsync(ct);
        }
        return Result<int>.Success(parent.Id);
    }

    public async Task<Result<List<UserResponse>>> GetUsersAsync(CancellationToken ct = default)
    {
        if (!_currentUser.IsAdmin && !_currentUser.IsAffairs)
            return Result<List<UserResponse>>.Failure(Error.Forbidden("Only an Admin or Student Affairs can list users."));
        var users = await _uow.Repository<AppUser>().GetAllAsync(ct);
        return Result<List<UserResponse>>.Success(users.OrderBy(u => u.FullName).Select(ToResponse).ToList());
    }

    public async Task<Result<UserResponse>> SetUserActiveAsync(int id, bool isActive, CancellationToken ct = default)
    {
        var gate = await Ownership.RequireAffairsPermissionAsync(
            _uow, _currentUser, p => p.CanActivateDeactivate,
            "Student Affairs is not permitted to activate or deactivate accounts.", ct);
        if (!gate.IsSuccess) return Result<UserResponse>.Failure(gate.Error!);
        var user = await _uow.Repository<AppUser>().GetByIdAsync(id, ct);
        if (user is null) return Result<UserResponse>.Failure(Error.NotFound("User"));
        user.IsActive = isActive;
        _uow.Repository<AppUser>().Update(user);
        await _uow.SaveChangesAsync(ct);
        return Result<UserResponse>.Success(ToResponse(user));
    }

    public async Task<Result<ResetPasswordResponse>> ResetUserPasswordAsync(int id, CancellationToken ct = default)
    {
        var gate = await Ownership.RequireAffairsPermissionAsync(
            _uow, _currentUser, p => p.CanResetPassword,
            "Student Affairs is not permitted to reset passwords.", ct);
        if (!gate.IsSuccess) return Result<ResetPasswordResponse>.Failure(gate.Error!);
        var user = await _uow.Repository<AppUser>().GetByIdAsync(id, ct);
        if (user is null) return Result<ResetPasswordResponse>.Failure(Error.NotFound("User"));
        var tempPassword = GenerateTempPassword();
        user.PasswordHash = _passwordHasher.Hash(tempPassword);
        _uow.Repository<AppUser>().Update(user);
        await _uow.SaveChangesAsync(ct);
        return Result<ResetPasswordResponse>.Success(new ResetPasswordResponse { TempPassword = tempPassword });
    }

    public async Task<Result> DeleteUserAsync(int id, CancellationToken ct = default)
    {
        var gate = await Ownership.RequireAffairsPermissionAsync(
            _uow, _currentUser, p => p.CanDeleteAccounts,
            "Student Affairs is not permitted to delete accounts.", ct);
        if (!gate.IsSuccess) return gate;
        if (_currentUser.UserId == id)
            return Result.Failure(Error.Forbidden("You cannot delete your own account."));
        var user = await _uow.Repository<AppUser>().GetByIdAsync(id, ct);
        if (user is null) return Result.Failure(Error.NotFound("User"));
        // Only the login account is deleted: the linked person record and its
        // history (enrollments, grades, attendance) are kept.
        var permissions = await _uow.Repository<AffairsPermissions>()
            .FirstOrDefaultAsync(p => p.UserId == id, ct);
        if (permissions is not null) _uow.Repository<AffairsPermissions>().Remove(permissions);
        var tokens = await _uow.Repository<PasswordResetToken>()
            .FindAsync(t => t.UserId == id, ct);
        foreach (var token in tokens) _uow.Repository<PasswordResetToken>().Remove(token);
        _uow.Repository<AppUser>().Remove(user);
        await _uow.SaveChangesAsync(ct);
        return Result.Success();
    }

    public async Task<Result> ChangePasswordAsync(ChangePasswordRequest request, CancellationToken ct = default)
    {
        if (_currentUser.UserId is null)
            return Result.Failure(Error.Unauthorized("Not signed in."));
        if (string.IsNullOrWhiteSpace(request.NewPassword) || request.NewPassword.Length < 8)
            return Result.Failure(Error.Validation("New password must be at least 8 characters."));
        var user = await _uow.Repository<AppUser>().GetByIdAsync(_currentUser.UserId.Value, ct);
        if (user is null) return Result.Failure(Error.NotFound("User"));
        if (!_passwordHasher.Verify(request.CurrentPassword, user.PasswordHash))
            return Result.Failure(Error.Unauthorized("Current password is incorrect."));
        user.PasswordHash = _passwordHasher.Hash(request.NewPassword);
        _uow.Repository<AppUser>().Update(user);
        await _uow.SaveChangesAsync(ct);
        return Result.Success();
    }

    public async Task<Result> ForgotPasswordAsync(ForgotPasswordRequest request, CancellationToken ct = default)
    {
        // Never reveal whether the email exists: the answer is always success.
        if (!string.IsNullOrWhiteSpace(request.Email))
        {
            var user = await _uow.Repository<AppUser>()
                .FirstOrDefaultAsync(u => u.Email == request.Email.Trim().ToLowerInvariant(), ct);
            if (user is not null)
            {
                // Invalidate any earlier unused tokens for this user.
                var oldTokens = await _uow.Repository<PasswordResetToken>()
                    .FindAsync(t => t.UserId == user.Id && t.UsedAt == null, ct);
                foreach (var old in oldTokens)
                {
                    old.UsedAt = DateTime.UtcNow;
                    _uow.Repository<PasswordResetToken>().Update(old);
                }
                var token = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32))
                    .Replace("+", "-").Replace("/", "_").TrimEnd('=');
                await _uow.Repository<PasswordResetToken>().AddAsync(new PasswordResetToken
                {
                    UserId = user.Id,
                    Token = token,
                    ExpiresAt = DateTime.UtcNow.AddHours(1)
                }, ct);
                await _uow.SaveChangesAsync(ct);
                // PRODUCTION: email the token to the user as a reset link instead
                // of returning it. The token is deliberately never returned by
                // this API, so a stranger cannot harvest reset links.
            }
        }
        return Result.Success();
    }

    public async Task<Result> ResetPasswordAsync(ResetPasswordRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.Token) ||
            string.IsNullOrWhiteSpace(request.NewPassword) || request.NewPassword.Length < 8)
            return Result.Failure(Error.Validation("A valid token and a new password of at least 8 characters are required."));
        var token = await _uow.Repository<PasswordResetToken>()
            .FirstOrDefaultAsync(t => t.Token == request.Token, ct);
        if (token is null || token.UsedAt is not null || token.ExpiresAt < DateTime.UtcNow)
            return Result.Failure(Error.Validation("The reset token is invalid or has expired."));
        var user = await _uow.Repository<AppUser>().GetByIdAsync(token.UserId, ct);
        if (user is null) return Result.Failure(Error.NotFound("User"));
        user.PasswordHash = _passwordHasher.Hash(request.NewPassword);
        _uow.Repository<AppUser>().Update(user);
        token.UsedAt = DateTime.UtcNow;
        _uow.Repository<PasswordResetToken>().Update(token);
        await _uow.SaveChangesAsync(ct);
        return Result.Success();
    }

    public async Task<Result<AffairsPermissionsDto>> GetAffairsPermissionsAsync(int userId, CancellationToken ct = default)
    {
        var user = await _uow.Repository<AppUser>().GetByIdAsync(userId, ct);
        if (user is null) return Result<AffairsPermissionsDto>.Failure(Error.NotFound("User"));
        if (user.Role != UserRole.Affairs)
            return Result<AffairsPermissionsDto>.Failure(Error.Validation("Permissions can only be configured for Affairs accounts."));
        var permissions = await Ownership.GetEffectivePermissionsAsync(_uow, userId, ct);
        return Result<AffairsPermissionsDto>.Success(ToPermissionsDto(userId, permissions));
    }

    public async Task<Result<AffairsPermissionsDto>> UpdateAffairsPermissionsAsync(int userId, AffairsPermissionsUpdateDto dto, CancellationToken ct = default)
    {
        var user = await _uow.Repository<AppUser>().GetByIdAsync(userId, ct);
        if (user is null) return Result<AffairsPermissionsDto>.Failure(Error.NotFound("User"));
        if (user.Role != UserRole.Affairs)
            return Result<AffairsPermissionsDto>.Failure(Error.Validation("Permissions can only be configured for Affairs accounts."));
        var permissions = await _uow.Repository<AffairsPermissions>()
            .FirstOrDefaultAsync(p => p.UserId == userId, ct)
            ?? new AffairsPermissions { UserId = userId };
        permissions.CanCreateStudentAccount = dto.CanCreateStudentAccount;
        permissions.CanCreateTeacherAccount = dto.CanCreateTeacherAccount;
        permissions.CanCreateParentAccount = dto.CanCreateParentAccount;
        permissions.CanCreateAffairsAccount = dto.CanCreateAffairsAccount;
        permissions.CanResetPassword = dto.CanResetPassword;
        permissions.CanActivateDeactivate = dto.CanActivateDeactivate;
        permissions.CanAddGrades = dto.CanAddGrades;
        permissions.CanEditStudents = dto.CanEditStudents;
        permissions.CanDeleteStudents = dto.CanDeleteStudents;
        permissions.CanDeleteAccounts = dto.CanDeleteAccounts;
        if (permissions.Id == 0)
            await _uow.Repository<AffairsPermissions>().AddAsync(permissions, ct);
        else
            _uow.Repository<AffairsPermissions>().Update(permissions);
        await _uow.SaveChangesAsync(ct);
        return Result<AffairsPermissionsDto>.Success(ToPermissionsDto(userId, permissions));
    }
}
