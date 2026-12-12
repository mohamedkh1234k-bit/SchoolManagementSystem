using School.Domain;

namespace School.Application.Interfaces;

/// <summary>Who is calling right now (from the JWT claims). Services use
/// this for ownership checks — never trust an id that came from the URL/body alone.</summary>
public interface ICurrentUserService
{
    int? UserId { get; }
    string? Email { get; }
    UserRole? Role { get; }
    int? LinkedStudentId { get; }
    int? LinkedTeacherId { get; }
    int? LinkedParentId { get; }
    bool IsAdmin { get; }
    bool IsTeacher { get; }
    bool IsStudent { get; }
    bool IsParent { get; }
    bool IsAffairs { get; }
    bool IsAccountant { get; }
}
