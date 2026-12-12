using School.Application.Common;
using School.Application.DTOs;
using School.Application.Interfaces;
using School.Domain;
using School.Domain.Entities;

namespace School.Application.Services;

/// <summary>
/// Parent notifications. A Parent sees only notifications addressed to them,
/// a Student sees notifications about themselves, and an Admin sees all.
/// Absence notifications are created by the attendance service when a record
/// is saved as Absent (only for parents who opted in).
/// </summary>
public sealed class NotificationService : INotificationService
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public NotificationService(IUnitOfWork uow, ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    internal static async Task<NotificationResponse> ToResponseAsync(
        IUnitOfWork uow, Notification notification, CancellationToken ct)
    {
        var parent = await uow.Repository<Parent>().GetByIdAsync(notification.ParentId, ct);
        var student = await uow.Repository<Student>().GetByIdAsync(notification.StudentId, ct);
        return new NotificationResponse
        {
            Id = notification.Id,
            ParentId = notification.ParentId,
            ParentName = parent?.FullName ?? string.Empty,
            StudentId = notification.StudentId,
            StudentName = student?.FullName ?? string.Empty,
            Type = notification.Type.ToString(),
            Title = notification.Title,
            Body = notification.Body,
            IsRead = notification.IsRead,
            CreatedAt = notification.CreatedAt
        };
    }

    private bool CanSee(Notification notification)
    {
        if (_currentUser.IsAdmin) return true;
        if (_currentUser.IsParent) return _currentUser.LinkedParentId == notification.ParentId;
        if (_currentUser.IsStudent) return _currentUser.LinkedStudentId == notification.StudentId;
        return false;
    }

    private Result RequireNotificationReader()
        => _currentUser.IsAdmin || _currentUser.IsParent || _currentUser.IsStudent
            ? Result.Success()
            : Result.Failure(Error.Forbidden("Notifications are only available to Admin, Parent and Student accounts."));

    public async Task<Result<List<NotificationResponse>>> GetAllAsync(
        bool unreadOnly = false, CancellationToken ct = default)
    {
        var gate = RequireNotificationReader();
        if (!gate.IsSuccess) return Result<List<NotificationResponse>>.Failure(gate.Error!);
        var all = await _uow.Repository<Notification>().GetAllAsync(ct);
        var result = new List<NotificationResponse>();
        foreach (var notification in all
                     .Where(CanSee)
                     .Where(n => !unreadOnly || !n.IsRead)
                     .OrderByDescending(n => n.CreatedAt).ThenByDescending(n => n.Id))
            result.Add(await ToResponseAsync(_uow, notification, ct));
        return Result<List<NotificationResponse>>.Success(result);
    }

    public async Task<Result<NotificationResponse>> MarkReadAsync(int id, CancellationToken ct = default)
    {
        var gate = RequireNotificationReader();
        if (!gate.IsSuccess) return Result<NotificationResponse>.Failure(gate.Error!);
        var notification = await _uow.Repository<Notification>().GetByIdAsync(id, ct);
        if (notification is null) return Result<NotificationResponse>.Failure(Error.NotFound("Notification"));
        if (!CanSee(notification))
            return Result<NotificationResponse>.Failure(
                Error.Forbidden("You can only mark your own notifications as read."));
        notification.IsRead = true;
        _uow.Repository<Notification>().Update(notification);
        await _uow.SaveChangesAsync(ct);
        return Result<NotificationResponse>.Success(await ToResponseAsync(_uow, notification, ct));
    }

    public async Task<Result> MarkAllReadAsync(CancellationToken ct = default)
    {
        var gate = RequireNotificationReader();
        if (!gate.IsSuccess) return gate;
        var all = await _uow.Repository<Notification>().GetAllAsync(ct);
        foreach (var notification in all.Where(CanSee).Where(n => !n.IsRead))
        {
            notification.IsRead = true;
            _uow.Repository<Notification>().Update(notification);
        }
        await _uow.SaveChangesAsync(ct);
        return Result.Success();
    }

    /// <summary>Creates one Absence notification per linked parent who opted in
    /// (CanReceiveNotifications). Called by AttendanceService in the same unit
    /// of work, so attendance + notifications save atomically. Attendance is
    /// unique per student per day, so this cannot double-notify for one absence.</summary>
    internal static async Task CreateAbsenceNotificationsAsync(
        IUnitOfWork uow, Attendance attendance, CancellationToken ct)
    {
        if (attendance.Status != AttendanceStatus.Absent) return;
        var enrollment = await uow.Repository<StudentEnrollment>()
            .GetByIdAsync(attendance.StudentEnrollmentId, ct);
        if (enrollment is null) return;
        var student = await uow.Repository<Student>().GetByIdAsync(enrollment.StudentId, ct);
        if (student is null) return;
        var klass = await uow.Repository<SchoolClass>().GetByIdAsync(enrollment.ClassId, ct);
        var links = await uow.Repository<StudentParent>()
            .FindAsync(sp => sp.StudentId == student.Id && sp.CanReceiveNotifications, ct);
        foreach (var link in links)
        {
            await uow.Repository<Notification>().AddAsync(new Notification
            {
                ParentId = link.ParentId,
                StudentId = student.Id,
                Type = NotificationType.Absence,
                Title = $"Absence: {student.FullName}",
                Body = $"{student.FullName} was marked absent on {attendance.Date:yyyy-MM-dd}" +
                       (klass is null ? "." : $" (class {klass.Name})."),
                IsRead = false
            }, ct);
        }
    }
}
