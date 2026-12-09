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

public sealed class RegisterRequest
{
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public string Role { get; set; } = "Student";
    public int? LinkedStudentId { get; set; }
    public int? LinkedTeacherId { get; set; }
    public int? LinkedParentId { get; set; }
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
