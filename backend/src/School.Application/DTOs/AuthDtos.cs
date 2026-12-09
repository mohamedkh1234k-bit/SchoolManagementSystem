namespace School.Application.DTOs;

public sealed class LoginRequest
{
    public string Email { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
}

public sealed class LoginResponse
{
    public string Token { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public int? LinkedStudentId { get; set; }
    public int? LinkedTeacherId { get; set; }
    public int? LinkedParentId { get; set; }
}

/// <summary>
/// Create an account AND its linked person record in one call.
/// Password is optional: when omitted, a temporary password is generated
/// and returned once in <see cref="RegisterResponse.TempPassword"/>.
/// Role-specific extras: Student needs DateOfBirth (+ optional ClassId to
/// enroll immediately); Teacher takes optional Subjects (subject names to
/// assign in ClassId); Parent takes optional ChildIds to link.
/// The older LinkedStudentId / LinkedTeacherId / LinkedParentId fields are
/// kept for callers that link to a person record that already exists.
/// </summary>
public sealed class RegisterRequest
{
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? Password { get; set; }
    public string Role { get; set; } = "Student";
    public DateTime? DateOfBirth { get; set; }
    public string? Gender { get; set; }
    public int? ClassId { get; set; }
    public List<string>? Subjects { get; set; }
    public List<int>? ChildIds { get; set; }
    public int? LinkedStudentId { get; set; }
    public int? LinkedTeacherId { get; set; }
    public int? LinkedParentId { get; set; }
}

/// <summary>Returned by POST /api/auth/register (201). TempPassword is only
/// present when the password was auto-generated, and is shown exactly once.</summary>
public sealed class RegisterResponse
{
    public int Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public int? LinkedStudentId { get; set; }
    public int? LinkedTeacherId { get; set; }
    public int? LinkedParentId { get; set; }
    public string? TempPassword { get; set; }
}

public sealed class UserResponse
{
    public int Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public int? LinkedStudentId { get; set; }
    public int? LinkedTeacherId { get; set; }
    public int? LinkedParentId { get; set; }
    public bool IsActive { get; set; }
}

public sealed class ChangePasswordRequest
{
    public string CurrentPassword { get; set; } = string.Empty;
    public string NewPassword { get; set; } = string.Empty;
}

public sealed class ForgotPasswordRequest
{
    public string Email { get; set; } = string.Empty;
}

public sealed class ResetPasswordRequest
{
    public string Token { get; set; } = string.Empty;
    public string NewPassword { get; set; } = string.Empty;
}

/// <summary>Returned by POST /api/auth/users/{id}/reset-password.
/// The temporary password is shown exactly once.</summary>
public sealed class ResetPasswordResponse
{
    public string TempPassword { get; set; } = string.Empty;
}

/// <summary>One row of per-user Affairs permission flags (see
/// <see cref="School.Domain.Entities.AffairsPermissions"/>).</summary>
public sealed class AffairsPermissionsDto
{
    public int UserId { get; set; }
    public bool CanCreateStudentAccount { get; set; }
    public bool CanCreateTeacherAccount { get; set; }
    public bool CanCreateParentAccount { get; set; }
    public bool CanCreateAffairsAccount { get; set; }
    public bool CanResetPassword { get; set; }
    public bool CanActivateDeactivate { get; set; }
    public bool CanAddGrades { get; set; }
    public bool CanEditStudents { get; set; }
    public bool CanDeleteStudents { get; set; }
    public bool CanDeleteAccounts { get; set; }
}

public sealed class AffairsPermissionsUpdateDto
{
    public bool CanCreateStudentAccount { get; set; }
    public bool CanCreateTeacherAccount { get; set; }
    public bool CanCreateParentAccount { get; set; }
    public bool CanCreateAffairsAccount { get; set; }
    public bool CanResetPassword { get; set; }
    public bool CanActivateDeactivate { get; set; }
    public bool CanAddGrades { get; set; }
    public bool CanEditStudents { get; set; }
    public bool CanDeleteStudents { get; set; }
    public bool CanDeleteAccounts { get; set; }
}
