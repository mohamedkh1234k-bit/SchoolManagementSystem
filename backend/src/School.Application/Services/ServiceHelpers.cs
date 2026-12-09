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

    /// <summary>May the current user see this student? Admin: yes. Student: only self.
    /// Parent: only a linked child. Teacher: only a student in one of their classes.</summary>
    public static async Task<Result> CanViewStudentAsync(IUnitOfWork uow, ICurrentUserService user, int studentId, CancellationToken ct)
    {
        if (user.IsAdmin) return Result.Success();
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

    /// <summary>May the current user see this class (its students, attendance, grades)?</summary>
    public static async Task<Result> CanViewClassAsync(IUnitOfWork uow, ICurrentUserService user, int classId, CancellationToken ct)
    {
        if (user.IsAdmin) return Result.Success();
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
}
