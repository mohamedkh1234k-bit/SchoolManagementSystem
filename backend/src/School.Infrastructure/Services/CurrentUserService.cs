using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using School.Application.Interfaces;
using School.Domain;

namespace School.Infrastructure.Services;

public sealed class CurrentUserService : ICurrentUserService
{
    private readonly IHttpContextAccessor _httpContextAccessor;

    public CurrentUserService(IHttpContextAccessor httpContextAccessor)
        => _httpContextAccessor = httpContextAccessor;

    private ClaimsPrincipal? User => _httpContextAccessor.HttpContext?.User;

    private int? ClaimInt(string type)
    {
        var value = User?.FindFirstValue(type);
        return int.TryParse(value, out var parsed) ? parsed : null;
    }

    public int? UserId => ClaimInt(ClaimTypes.NameIdentifier);
    public string? Email => User?.FindFirstValue(ClaimTypes.Email);
    public UserRole? Role
    {
        get
        {
            var value = User?.FindFirstValue(ClaimTypes.Role);
            return Enum.TryParse<UserRole>(value, true, out var role) ? role : null;
        }
    }
    public int? LinkedStudentId => ClaimInt("studentId");
    public int? LinkedTeacherId => ClaimInt("teacherId");
    public int? LinkedParentId => ClaimInt("parentId");
    public bool IsAdmin => Role == UserRole.Admin;
    public bool IsTeacher => Role == UserRole.Teacher;
    public bool IsStudent => Role == UserRole.Student;
    public bool IsParent => Role == UserRole.Parent;
    public bool IsAffairs => Role == UserRole.Affairs;
    public bool IsAccountant => Role == UserRole.Accountant;
}
