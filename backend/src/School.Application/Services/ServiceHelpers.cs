using School.Application.Common;
using School.Application.Interfaces;
using School.Domain;
using School.Domain.Entities;

namespace School.Application.Services;

/// <summary>
/// Ownership rules live here so every service enforces them the same way.
/// Hiding a button in the frontend is never enough: the backend checks
/// ownership on every read and write.
/// </summary>
internal static class Ownership
{
    public static async Task<bool> IsLinkedChildAsync(IUnitOfWork uow, int parentId, int studentId, CancellationToken ct)
        => await uow.Repository<StudentParent>()
            .AnyAsync(sp => sp.ParentId == parentId && sp.StudentId == studentId, ct);

    public static async Task<bool> TeacherTeachesClassAsync(IUnitOfWork uow, int teacherId, int classId, CancellationToken ct)
        => await uow.Repository<TeachingAssignment>()
            .AnyAsync(a => a.TeacherId == teacherId && a.ClassId == classId && a.IsActive, ct);

    public static async Task<bool> TeacherTeachesAsync(IUnitOfWork uow, int teacherId, int classId, int gradeSubjectId, CancellationToken ct)
        => await uow.Repository<TeachingAssignment>()
            .AnyAsync(a => a.TeacherId == teacherId && a.ClassId == classId && a.GradeSubjectId == gradeSubjectId && a.IsActive, ct);

    public static async Task<StudentEnrollment?> ActiveEnrollmentAsync(IUnitOfWork uow, int studentId, CancellationToken ct)
        => await uow.Repository<StudentEnrollment>()
            .FirstOrDefaultAsync(e => e.StudentId == studentId && e.Status == EnrollmentStatus.Active, ct);

    /// <summary>May the current user see this student? Admin: yes. Affairs: yes
    /// (permitted basic info — Affairs manages student records). Student: only self.
    /// Parent: only a linked child. Teacher: only a student in one of their classes.</summary>
    public static async Task<Result> CanViewStudentAsync(IUnitOfWork uow, ICurrentUserService user, int studentId, CancellationToken ct)
    {
        if (user.IsAdmin) return Result.Success();
        if (user.IsAffairs) return Result.Success();
        if (user.IsStudent)
            return user.LinkedStudentId == studentId
                ? Result.Success()
                : Result.Failure(Error.Forbidden("Students can only view their own record."));
        if (user.IsParent)
        {
            if (user.LinkedParentId is null) return Result.Failure(Error.Forbidden("No parent profile is linked to this account."));
            return await IsLinkedChildAsync(uow, user.LinkedParentId.Value, studentId, ct)
                ? Result.Success()
                : Result.Failure(Error.Forbidden("Parents can only view their own children."));
        }
        if (user.IsTeacher)
        {
            if (user.LinkedTeacherId is null) return Result.Failure(Error.Forbidden("No teacher profile is linked to this account."));
            var enrollment = await ActiveEnrollmentAsync(uow, studentId, ct);
            if (enrollment is null) return Result.Failure(Error.Forbidden("Teacher can only view students in their assigned classes."));
            return await TeacherTeachesClassAsync(uow, user.LinkedTeacherId.Value, enrollment.ClassId, ct)
                ? Result.Success()
                : Result.Failure(Error.Forbidden("Teacher can only view students in their assigned classes."));
        }
        return Result.Failure(Error.Unauthorized("Unknown role."));
    }

    /// <summary>May the current user see this class (its students, attendance, grades)?
    /// Admin: yes. Affairs: yes (basic read — Affairs enrolls students into classes).
    /// Teacher: only assigned classes. Student: only own class. Parent: only children's classes.</summary>
    public static async Task<Result> CanViewClassAsync(IUnitOfWork uow, ICurrentUserService user, int classId, CancellationToken ct)
    {
        if (user.IsAdmin) return Result.Success();
        if (user.IsAffairs) return Result.Success();
        if (user.IsTeacher)
        {
            if (user.LinkedTeacherId is null) return Result.Failure(Error.Forbidden("No teacher profile is linked to this account."));
            return await TeacherTeachesClassAsync(uow, user.LinkedTeacherId.Value, classId, ct)
                ? Result.Success()
                : Result.Failure(Error.Forbidden("Teachers can only view their assigned classes."));
        }
        if (user.IsStudent)
        {
            if (user.LinkedStudentId is null) return Result.Failure(Error.Forbidden("No student profile is linked to this account."));
            var enrollment = await ActiveEnrollmentAsync(uow, user.LinkedStudentId.Value, ct);
            return enrollment is not null && enrollment.ClassId == classId
                ? Result.Success()
                : Result.Failure(Error.Forbidden("Students can only view their own class."));
        }
        if (user.IsParent)
        {
            if (user.LinkedParentId is null) return Result.Failure(Error.Forbidden("No parent profile is linked to this account."));
            var children = await uow.Repository<StudentParent>()
                .FindAsync(sp => sp.ParentId == user.LinkedParentId.Value, ct);
            foreach (var link in children)
            {
                var enrollment = await ActiveEnrollmentAsync(uow, link.StudentId, ct);
                if (enrollment is not null && enrollment.ClassId == classId) return Result.Success();
            }
            return Result.Failure(Error.Forbidden("Parents can only view their children's classes."));
        }
        return Result.Failure(Error.Unauthorized("Unknown role."));
    }

    // --- Affairs permission flags ------------------------------------------

    /// <summary>Stored flags for an Affairs user, or the spec defaults when no
    /// row exists yet (a missing row is never an error — it means "defaults").</summary>
    public static async Task<AffairsPermissions> GetEffectivePermissionsAsync(IUnitOfWork uow, int userId, CancellationToken ct)
        => await uow.Repository<AffairsPermissions>()
            .FirstOrDefaultAsync(p => p.UserId == userId, ct)
            ?? new AffairsPermissions { UserId = userId };

    /// <summary>Gate for Affairs-only actions. Admins always pass; anyone who
    /// is not an Admin or Affairs user fails; an Affairs user passes only when
    /// the selected flag is granted.</summary>
    public static async Task<Result> RequireAffairsPermissionAsync(
        IUnitOfWork uow, ICurrentUserService user, Func<AffairsPermissions, bool> check,
        string message, CancellationToken ct)
    {
        if (user.IsAdmin) return Result.Success();
        if (!user.IsAffairs || user.UserId is null)
            return Result.Failure(Error.Forbidden(message));
        var permissions = await GetEffectivePermissionsAsync(uow, user.UserId.Value, ct);
        return check(permissions)
            ? Result.Success()
            : Result.Failure(Error.Forbidden(message));
    }

    // --- List scoping ------------------------------------------------------

    /// <summary>Student ids the current user may see in list endpoints.
    /// Null means "all" (Admin / Affairs). Everyone else only sees their own scope:
    /// Teacher → students in assigned classes; Student → self; Parent → linked children.</summary>
    public static async Task<HashSet<int>?> VisibleStudentIdsAsync(IUnitOfWork uow, ICurrentUserService user, CancellationToken ct)
    {
        if (user.IsAdmin || user.IsAffairs) return null;
        if (user.IsStudent)
            return user.LinkedStudentId is null ? new HashSet<int>() : new HashSet<int> { user.LinkedStudentId.Value };
        if (user.IsParent)
        {
            if (user.LinkedParentId is null) return new HashSet<int>();
            var links = await uow.Repository<StudentParent>().FindAsync(sp => sp.ParentId == user.LinkedParentId.Value, ct);
            return links.Select(l => l.StudentId).ToHashSet();
        }
        if (user.IsTeacher)
        {
            if (user.LinkedTeacherId is null) return new HashSet<int>();
            var classIds = await AssignedClassIdsAsync(uow, user.LinkedTeacherId.Value, ct);
            if (classIds.Count == 0) return new HashSet<int>();
            var enrollments = await uow.Repository<StudentEnrollment>()
                .FindAsync(e => classIds.Contains(e.ClassId) && e.Status == EnrollmentStatus.Active, ct);
            return enrollments.Select(e => e.StudentId).ToHashSet();
        }
        return new HashSet<int>();
    }

    /// <summary>Class ids the current user may see in list endpoints.
    /// Null means "all" (Admin / Affairs). Teacher → assigned classes;
    /// Student → own class; Parent → children's classes.</summary>
    public static async Task<HashSet<int>?> VisibleClassIdsAsync(IUnitOfWork uow, ICurrentUserService user, CancellationToken ct)
    {
        if (user.IsAdmin || user.IsAffairs) return null;
        if (user.IsTeacher)
        {
            if (user.LinkedTeacherId is null) return new HashSet<int>();
            return await AssignedClassIdsAsync(uow, user.LinkedTeacherId.Value, ct);
        }
        if (user.IsStudent)
        {
            if (user.LinkedStudentId is null) return new HashSet<int>();
            var enrollment = await ActiveEnrollmentAsync(uow, user.LinkedStudentId.Value, ct);
            return enrollment is null ? new HashSet<int>() : new HashSet<int> { enrollment.ClassId };
        }
        if (user.IsParent)
        {
            if (user.LinkedParentId is null) return new HashSet<int>();
            var links = await uow.Repository<StudentParent>().FindAsync(sp => sp.ParentId == user.LinkedParentId.Value, ct);
            var classIds = new HashSet<int>();
            foreach (var link in links)
            {
                var enrollment = await ActiveEnrollmentAsync(uow, link.StudentId, ct);
                if (enrollment is not null) classIds.Add(enrollment.ClassId);
            }
            return classIds;
        }
        return new HashSet<int>();
    }

    /// <summary>Class ids a teacher is actively assigned to.</summary>
    public static async Task<HashSet<int>> AssignedClassIdsAsync(IUnitOfWork uow, int teacherId, CancellationToken ct)
    {
        var assignments = await uow.Repository<TeachingAssignment>()
            .FindAsync(a => a.TeacherId == teacherId && a.IsActive, ct);
        return assignments.Select(a => a.ClassId).ToHashSet();
    }

    /// <summary>Enrollment ids the current user may see in list endpoints.
    /// Null means "all" (Admin / Affairs). Teacher → enrollments in assigned
    /// classes; Student → own enrollments; Parent → children's enrollments.</summary>
    public static async Task<HashSet<int>?> VisibleEnrollmentIdsAsync(IUnitOfWork uow, ICurrentUserService user, CancellationToken ct)
    {
        if (user.IsAdmin || user.IsAffairs) return null;
        var enrollments = await uow.Repository<StudentEnrollment>().GetAllAsync(ct);
        if (user.IsTeacher)
        {
            if (user.LinkedTeacherId is null) return new HashSet<int>();
            var classIds = await AssignedClassIdsAsync(uow, user.LinkedTeacherId.Value, ct);
            return enrollments.Where(e => classIds.Contains(e.ClassId)).Select(e => e.Id).ToHashSet();
        }
        var studentIds = await VisibleStudentIdsAsync(uow, user, ct);
        if (studentIds is null) return null;
        return enrollments.Where(e => studentIds.Contains(e.StudentId)).Select(e => e.Id).ToHashSet();
    }
}
