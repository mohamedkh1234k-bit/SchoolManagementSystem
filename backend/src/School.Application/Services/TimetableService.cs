using School.Application.Common;
using School.Application.DTOs;
using School.Application.Interfaces;
using School.Domain;
using School.Domain.Entities;

namespace School.Application.Services;

public sealed class TimetableService : ITimetableService
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public TimetableService(IUnitOfWork uow, ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    internal static async Task<TimetableResponse> ToResponseAsync(IUnitOfWork uow, TimetableEntry t, CancellationToken ct)
    {
        var klass = await uow.Repository<SchoolClass>().GetByIdAsync(t.ClassId, ct);
        var gs = await uow.Repository<GradeSubject>().GetByIdAsync(t.GradeSubjectId, ct);
        string subjectName = string.Empty;
        if (gs is not null)
        {
            var subject = await uow.Repository<Subject>().GetByIdAsync(gs.SubjectId, ct);
            subjectName = subject?.Name ?? string.Empty;
        }
        var teacher = await uow.Repository<Teacher>().GetByIdAsync(t.TeacherId, ct);
        return new TimetableResponse
        {
            Id = t.Id,
            ClassId = t.ClassId,
            ClassName = klass?.Name ?? string.Empty,
            GradeSubjectId = t.GradeSubjectId,
            SubjectName = subjectName,
            TeacherId = t.TeacherId,
            TeacherName = teacher?.FullName ?? string.Empty,
            DayOfWeek = t.DayOfWeek.ToString(),
            StartTime = t.StartTime,
            EndTime = t.EndTime,
            Room = t.Room
        };
    }

    private static bool Overlaps(TimeSpan startA, TimeSpan endA, TimeSpan startB, TimeSpan endB)
        => startA < endB && startB < endA;

    /// <summary>Plain list for GET /api/timetable. Role-scoped: Admin/Affairs see
    /// all; Teacher sees own entries; Student sees own class; Parent sees
    /// children's classes.</summary>
    public async Task<Result<List<TimetableResponse>>> GetAllAsync(CancellationToken ct = default)
    {
        var all = await _uow.Repository<TimetableEntry>().GetAllAsync(ct);
        IEnumerable<TimetableEntry> filtered = all;
        if (_currentUser.IsTeacher)
        {
            if (_currentUser.LinkedTeacherId is null)
                return Result<List<TimetableResponse>>.Success(new List<TimetableResponse>());
            filtered = all.Where(t => t.TeacherId == _currentUser.LinkedTeacherId.Value);
        }
        else if (!_currentUser.IsAdmin && !_currentUser.IsAffairs)
        {
            var visibleClassIds = await Ownership.VisibleClassIdsAsync(_uow, _currentUser, ct);
            filtered = all.Where(t => visibleClassIds is not null && visibleClassIds.Contains(t.ClassId));
        }
        var result = new List<TimetableResponse>();
        foreach (var t in filtered.OrderBy(t => t.DayOfWeek).ThenBy(t => t.StartTime))
            result.Add(await ToResponseAsync(_uow, t, ct));
        return Result<List<TimetableResponse>>.Success(result);
    }

    public async Task<Result<List<TimetableResponse>>> GetByClassAsync(int classId, CancellationToken ct = default)
    {
        var allowed = await Ownership.CanViewClassAsync(_uow, _currentUser, classId, ct);
        if (!allowed.IsSuccess) return Result<List<TimetableResponse>>.Failure(allowed.Error!);
        var entries = await _uow.Repository<TimetableEntry>().FindAsync(t => t.ClassId == classId, ct);
        var result = new List<TimetableResponse>();
        foreach (var t in entries.OrderBy(t => t.DayOfWeek).ThenBy(t => t.StartTime))
            result.Add(await ToResponseAsync(_uow, t, ct));
        return Result<List<TimetableResponse>>.Success(result);
    }

    public async Task<Result<List<TimetableResponse>>> GetByTeacherAsync(int teacherId, CancellationToken ct = default)
    {
        if (_currentUser.IsTeacher && _currentUser.LinkedTeacherId != teacherId)
            return Result<List<TimetableResponse>>.Failure(Error.Forbidden("Teachers can only view their own timetable."));
        if (_currentUser.IsStudent || _currentUser.IsParent)
            return Result<List<TimetableResponse>>.Failure(Error.Forbidden("Students and parents view timetables through their own class, not by teacher."));
        var entries = await _uow.Repository<TimetableEntry>().FindAsync(t => t.TeacherId == teacherId, ct);
        var result = new List<TimetableResponse>();
        foreach (var t in entries.OrderBy(t => t.DayOfWeek).ThenBy(t => t.StartTime))
            result.Add(await ToResponseAsync(_uow, t, ct));
        return Result<List<TimetableResponse>>.Success(result);
    }

    public async Task<Result<TimetableResponse>> CreateAsync(TimetableCreateDto dto, CancellationToken ct = default)
    {
        if (dto.StartTime >= dto.EndTime)
            return Result<TimetableResponse>.Failure(Error.Validation("StartTime must be before EndTime."));
        if (dto.DayOfWeek < 0 || dto.DayOfWeek > 6)
            return Result<TimetableResponse>.Failure(Error.Validation("DayOfWeek must be 0 (Sunday) to 6 (Saturday)."));
        var klass = await _uow.Repository<SchoolClass>().GetByIdAsync(dto.ClassId, ct);
        if (klass is null) return Result<TimetableResponse>.Failure(Error.NotFound("Class"));
        var gs = await _uow.Repository<GradeSubject>().GetByIdAsync(dto.GradeSubjectId, ct);
        if (gs is null) return Result<TimetableResponse>.Failure(Error.NotFound("Grade subject"));
        if (gs.GradeLevelId != klass.GradeLevelId || gs.AcademicYearId != klass.AcademicYearId)
            return Result<TimetableResponse>.Failure(Error.Validation(
                "The subject is not allocated to this class's grade in this academic year."));
        var teacher = await _uow.Repository<Teacher>().GetByIdAsync(dto.TeacherId, ct);
        if (teacher is null) return Result<TimetableResponse>.Failure(Error.NotFound("Teacher"));
        if (!teacher.IsActive) return Result<TimetableResponse>.Failure(Error.Conflict("Cannot schedule a disabled teacher."));
        // The lesson must be backed by an active teaching assignment.
        if (!await Ownership.TeacherTeachesAsync(_uow, dto.TeacherId, dto.ClassId, dto.GradeSubjectId, ct))
            return Result<TimetableResponse>.Failure(Error.Conflict(
                "No active teaching assignment exists for this teacher, class and subject."));
        var day = (DayOfWeek)dto.DayOfWeek;
        var sameDay = await _uow.Repository<TimetableEntry>().FindAsync(t => t.DayOfWeek == day, ct);
        if (sameDay.Any(t => t.TeacherId == dto.TeacherId && Overlaps(dto.StartTime, dto.EndTime, t.StartTime, t.EndTime)))
            return Result<TimetableResponse>.Failure(Error.Conflict(
                "Teacher already has a lesson at this time on this day."));
        if (sameDay.Any(t => t.ClassId == dto.ClassId && Overlaps(dto.StartTime, dto.EndTime, t.StartTime, t.EndTime)))
            return Result<TimetableResponse>.Failure(Error.Conflict(
                "Class already has a lesson at this time on this day."));

        var entry = new TimetableEntry
        {
            ClassId = dto.ClassId,
            GradeSubjectId = dto.GradeSubjectId,
            TeacherId = dto.TeacherId,
            DayOfWeek = day,
            StartTime = dto.StartTime,
            EndTime = dto.EndTime,
            Room = dto.Room
        };
        await _uow.Repository<TimetableEntry>().AddAsync(entry, ct);
        await _uow.SaveChangesAsync(ct);
        return Result<TimetableResponse>.Success(await ToResponseAsync(_uow, entry, ct));
    }

    public async Task<Result> DeleteAsync(int id, CancellationToken ct = default)
    {
        var entry = await _uow.Repository<TimetableEntry>().GetByIdAsync(id, ct);
        if (entry is null) return Result.Failure(Error.NotFound("Timetable entry"));
        _uow.Repository<TimetableEntry>().Remove(entry);
        await _uow.SaveChangesAsync(ct);
        return Result.Success();
    }
}

public sealed class AnnouncementService : IAnnouncementService
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public AnnouncementService(IUnitOfWork uow, ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    private static AnnouncementResponse ToResponse(Announcement a) => new()
    {
        Id = a.Id,
        Title = a.Title,
        Body = a.Body,
        Audience = a.Audience.ToString(),
        AcademicYearId = a.AcademicYearId,
        CreatedAt = a.CreatedAt
    };

    public async Task<Result<List<AnnouncementResponse>>> GetAllAsync(string? audience = null, CancellationToken ct = default)
    {
        var all = await _uow.Repository<Announcement>().GetAllAsync(ct);
        // Each role only sees announcements meant for them (plus "All").
        var visible = all.Where(a =>
            _currentUser.IsAdmin ||
            a.Audience == AnnouncementAudience.All ||
            (_currentUser.IsTeacher && a.Audience == AnnouncementAudience.Teachers) ||
            (_currentUser.IsStudent && a.Audience == AnnouncementAudience.Students) ||
            (_currentUser.IsParent && a.Audience == AnnouncementAudience.Parents));
        if (!string.IsNullOrWhiteSpace(audience) &&
            Enum.TryParse<AnnouncementAudience>(audience, true, out var parsed))
            visible = visible.Where(a => a.Audience == parsed || a.Audience == AnnouncementAudience.All);
        return Result<List<AnnouncementResponse>>.Success(
            visible.OrderByDescending(a => a.CreatedAt).Select(ToResponse).ToList());
    }

    public async Task<Result<AnnouncementResponse>> CreateAsync(AnnouncementCreateDto dto, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dto.Title))
            return Result<AnnouncementResponse>.Failure(Error.Validation("Title is required."));
        if (string.IsNullOrWhiteSpace(dto.Body))
            return Result<AnnouncementResponse>.Failure(Error.Validation("Body is required."));
        if (!Enum.TryParse<AnnouncementAudience>(dto.Audience, true, out var audience))
            return Result<AnnouncementResponse>.Failure(Error.Validation($"Unknown audience '{dto.Audience}'."));
        if (dto.AcademicYearId is not null)
        {
            var year = await _uow.Repository<AcademicYear>().GetByIdAsync(dto.AcademicYearId.Value, ct);
            if (year is null) return Result<AnnouncementResponse>.Failure(Error.NotFound("Academic year"));
        }
        var announcement = new Announcement
        {
            Title = dto.Title.Trim(),
            Body = dto.Body.Trim(),
            Audience = audience,
            AcademicYearId = dto.AcademicYearId
        };
        await _uow.Repository<Announcement>().AddAsync(announcement, ct);
        await _uow.SaveChangesAsync(ct);
        return Result<AnnouncementResponse>.Success(ToResponse(announcement));
    }

    public async Task<Result> DeleteAsync(int id, CancellationToken ct = default)
    {
        var announcement = await _uow.Repository<Announcement>().GetByIdAsync(id, ct);
        if (announcement is null) return Result.Failure(Error.NotFound("Announcement"));
        _uow.Repository<Announcement>().Remove(announcement);
        await _uow.SaveChangesAsync(ct);
        return Result.Success();
    }
}
