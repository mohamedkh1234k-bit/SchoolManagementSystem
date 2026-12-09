using School.Application.Common;
using School.Application.DTOs;
using School.Application.Interfaces;
using School.Domain;
using School.Domain.Entities;

namespace School.Application.Services;

public sealed class AcademicYearService : IAcademicYearService
{
    private readonly IUnitOfWork _uow;

    public AcademicYearService(IUnitOfWork uow) => _uow = uow;

    private static AcademicYearResponse ToResponse(AcademicYear y) => new()
    {
        Id = y.Id,
        Name = y.Name,
        StartDate = y.StartDate,
        EndDate = y.EndDate,
        Status = y.Status.ToString()
    };

    public async Task<Result<List<AcademicYearResponse>>> GetAllAsync(CancellationToken ct = default)
    {
        var years = await _uow.Repository<AcademicYear>().GetAllAsync(ct);
        return Result<List<AcademicYearResponse>>.Success(
            years.OrderByDescending(y => y.StartDate).Select(ToResponse).ToList());
    }

    public async Task<Result<AcademicYearResponse>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var year = await _uow.Repository<AcademicYear>().GetByIdAsync(id, ct);
        return year is null
            ? Result<AcademicYearResponse>.Failure(Error.NotFound("Academic year"))
            : Result<AcademicYearResponse>.Success(ToResponse(year));
    }

    public async Task<Result<AcademicYearResponse>> CreateAsync(AcademicYearCreateDto dto, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dto.Name))
            return Result<AcademicYearResponse>.Failure(Error.Validation("Academic year name is required."));
        if (dto.EndDate <= dto.StartDate)
            return Result<AcademicYearResponse>.Failure(Error.Validation("EndDate must be after StartDate."));
        if (await _uow.Repository<AcademicYear>().AnyAsync(y => y.Name == dto.Name.Trim(), ct))
            return Result<AcademicYearResponse>.Failure(Error.Conflict($"An academic year named '{dto.Name.Trim()}' already exists."));

        // New years always start as Planned. "Current year" is derived from
        // which year is Active — it is never a free-standing flag.
        var year = new AcademicYear
        {
            Name = dto.Name.Trim(),
            StartDate = dto.StartDate,
            EndDate = dto.EndDate,
            Status = AcademicYearStatus.Planned
        };
        await _uow.Repository<AcademicYear>().AddAsync(year, ct);
        await _uow.SaveChangesAsync(ct);
        return Result<AcademicYearResponse>.Success(ToResponse(year));
    }

    public async Task<Result<AcademicYearResponse>> UpdateAsync(int id, AcademicYearUpdateDto dto, CancellationToken ct = default)
    {
        var year = await _uow.Repository<AcademicYear>().GetByIdAsync(id, ct);
        if (year is null) return Result<AcademicYearResponse>.Failure(Error.NotFound("Academic year"));
        if (string.IsNullOrWhiteSpace(dto.Name))
            return Result<AcademicYearResponse>.Failure(Error.Validation("Academic year name is required."));
        if (dto.EndDate <= dto.StartDate)
            return Result<AcademicYearResponse>.Failure(Error.Validation("EndDate must be after StartDate."));
        if (!Enum.TryParse<AcademicYearStatus>(dto.Status, true, out var status))
            return Result<AcademicYearResponse>.Failure(Error.Validation($"Unknown status '{dto.Status}'."));
        if (await _uow.Repository<AcademicYear>().AnyAsync(y => y.Name == dto.Name.Trim() && y.Id != id, ct))
            return Result<AcademicYearResponse>.Failure(Error.Conflict($"An academic year named '{dto.Name.Trim()}' already exists."));

        var datesChanged = year.StartDate != dto.StartDate || year.EndDate != dto.EndDate;
        if (datesChanged)
        {
            var linkedClasses = await _uow.Repository<SchoolClass>().AnyAsync(c => c.AcademicYearId == id, ct);
            var linkedEnrollments = await _uow.Repository<StudentEnrollment>().AnyAsync(e => e.AcademicYearId == id, ct);
            if (linkedClasses || linkedEnrollments)
                return Result<AcademicYearResponse>.Failure(Error.Conflict(
                    "Cannot change the dates of a year that already has classes or enrollments."));
        }

        if (status == AcademicYearStatus.Active && year.Status != AcademicYearStatus.Active)
        {
            var others = await _uow.Repository<AcademicYear>()
                .FindAsync(y => y.Status == AcademicYearStatus.Active && y.Id != id, ct);
            foreach (var other in others) other.Status = AcademicYearStatus.Completed;
        }

        year.Name = dto.Name.Trim();
        year.StartDate = dto.StartDate;
        year.EndDate = dto.EndDate;
        year.Status = status;
        _uow.Repository<AcademicYear>().Update(year);
        await _uow.SaveChangesAsync(ct);
        return Result<AcademicYearResponse>.Success(ToResponse(year));
    }

    public async Task<Result<AcademicYearResponse>> ActivateAsync(int id, CancellationToken ct = default)
    {
        var year = await _uow.Repository<AcademicYear>().GetByIdAsync(id, ct);
        if (year is null) return Result<AcademicYearResponse>.Failure(Error.NotFound("Academic year"));
        if (year.Status == AcademicYearStatus.Cancelled)
            return Result<AcademicYearResponse>.Failure(Error.Conflict("A cancelled year cannot be activated."));
        if (year.Status == AcademicYearStatus.Completed)
            return Result<AcademicYearResponse>.Failure(Error.Conflict("A completed year cannot be re-activated."));

        var others = await _uow.Repository<AcademicYear>()
            .FindAsync(y => y.Status == AcademicYearStatus.Active && y.Id != id, ct);
        foreach (var other in others) other.Status = AcademicYearStatus.Completed;

        year.Status = AcademicYearStatus.Active;
        _uow.Repository<AcademicYear>().Update(year);
        await _uow.SaveChangesAsync(ct);
        return Result<AcademicYearResponse>.Success(ToResponse(year));
    }

    public async Task<Result> DeleteAsync(int id, CancellationToken ct = default)
    {
        var year = await _uow.Repository<AcademicYear>().GetByIdAsync(id, ct);
        if (year is null) return Result.Failure(Error.NotFound("Academic year"));
        if (year.Status == AcademicYearStatus.Active)
            return Result.Failure(Error.Conflict("Cannot delete the active academic year."));
        var hasLinks =
            await _uow.Repository<SchoolClass>().AnyAsync(c => c.AcademicYearId == id, ct) ||
            await _uow.Repository<StudentEnrollment>().AnyAsync(e => e.AcademicYearId == id, ct) ||
            await _uow.Repository<GradeSubject>().AnyAsync(g => g.AcademicYearId == id, ct);
        if (hasLinks)
            return Result.Failure(Error.Conflict("Cannot delete a year that has classes, enrollments or subjects linked to it."));

        _uow.Repository<AcademicYear>().Remove(year);
        await _uow.SaveChangesAsync(ct);
        return Result.Success();
    }
}
