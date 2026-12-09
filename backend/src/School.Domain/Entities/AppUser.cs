namespace School.Domain.Entities;

/// <summary>
/// Login account. One user has one role and is optionally linked to exactly
/// one person record (student / teacher / parent) — that link is what the
/// ownership checks in the services use.
/// </summary>
public class AppUser : BaseEntity
{
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public UserRole Role { get; set; }
    public int? LinkedStudentId { get; set; }
    public Student? LinkedStudent { get; set; }
    public int? LinkedTeacherId { get; set; }
    public Teacher? LinkedTeacher { get; set; }
    public int? LinkedParentId { get; set; }
    public Parent? LinkedParent { get; set; }
    public bool IsActive { get; set; } = true;
}
