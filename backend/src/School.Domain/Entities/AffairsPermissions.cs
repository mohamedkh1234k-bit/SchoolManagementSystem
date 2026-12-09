namespace School.Domain.Entities;

/// <summary>
/// Per-user permission flags for the Student Affairs (الشئون) role.
/// One row per Affairs user (UserId is unique). Admins are never gated by
/// these flags — an Admin can do everything. A missing row means "defaults".
/// Defaults follow the spec: Affairs can create Student/Teacher/Parent
/// accounts, reset passwords and activate/deactivate accounts, but cannot
/// create Admin/Affairs accounts, add grades, edit/delete students or
/// delete accounts until an Admin explicitly grants it.
/// </summary>
public class AffairsPermissions : BaseEntity
{
    public int UserId { get; set; }
    public AppUser User { get; set; } = null!;

    public bool CanCreateStudentAccount { get; set; } = true;
    public bool CanCreateTeacherAccount { get; set; } = true;
    public bool CanCreateParentAccount { get; set; } = true;
    public bool CanCreateAffairsAccount { get; set; } = false;
    public bool CanResetPassword { get; set; } = true;
    public bool CanActivateDeactivate { get; set; } = true;
    public bool CanAddGrades { get; set; } = false;
    public bool CanEditStudents { get; set; } = false;
    public bool CanDeleteStudents { get; set; } = false;
    public bool CanDeleteAccounts { get; set; } = false;
}
