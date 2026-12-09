using School.Application.Common;
using School.Application.DTOs;
using School.Application.Interfaces;
using School.Domain;
using School.Domain.Entities;

namespace School.Application.Services;

public sealed class StageService : IStageService
{
    private readonly IUnitOfWork _uow;
    public StageService(IUnitOfWork uow) => _uow = uow;

    private static StageResponse ToResponse(EducationalStage s) => new() { Id = s.Id, Name = s.Name, IsActive = s.IsActive };

    public async Task<Result<List<StageResponse>>> GetAllAsync(CancellationToken ct = default)
    {
        var stages = await _uow.Repository<EducationalStage>().GetAllAsync(ct);
        return Result<List<StageResponse>>.Success(stages.OrderBy(s => s.Name).Select(ToResponse).ToList());
    }

    public async Task<Result<StageResponse>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var stage = await _uow.Repository<EducationalStage>().GetByIdAsync(id, ct);
        return stage is null
            ? Result<StageResponse>.Failure(Error.NotFound("Educational stage"))
            : Result<StageResponse>.Success(ToResponse(stage));
    }

    public async Task<Result<StageResponse>> CreateAsync(StageCreateDto dto, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dto.Name))
            return Result<StageResponse>.Failure(Error.Validation("Stage name is required."));
        if (await _uow.Repository<EducationalStage>().AnyAsync(s => s.Name == dto.Name.Trim(), ct))
            return Result<StageResponse>.Failure(Error.Conflict($"A stage named '{dto.Name.Trim()}' already exists."));
        var stage = new EducationalStage { Name = dto.Name.Trim() };
        await _uow.Repository<EducationalStage>().AddAsync(stage, ct);
        await _uow.SaveChangesAsync(ct);
        return Result<StageResponse>.Success(ToResponse(stage));
    }

    public async Task<Result<StageResponse>> UpdateAsync(int id, StageCreateDto dto, CancellationToken ct = default)
    {
        var stage = await _uow.Repository<EducationalStage>().GetByIdAsync(id, ct);
        if (stage is null) return Result<StageResponse>.Failure(Error.NotFound("Educational stage"));
        if (string.IsNullOrWhiteSpace(dto.Name))
            return Result<StageResponse>.Failure(Error.Validation("Stage name is required."));
        if (await _uow.Repository<EducationalStage>().AnyAsync(s => s.Name == dto.Name.Trim() && s.Id != id, ct))
            return Result<StageResponse>.Failure(Error.Conflict($"A stage named '{dto.Name.Trim()}' already exists."));
        stage.Name = dto.Name.Trim();
        _uow.Repository<EducationalStage>().Update(stage);
        await _uow.SaveChangesAsync(ct);
        return Result<StageResponse>.Success(ToResponse(stage));
    }

    public async Task<Result<StageResponse>> SetActiveAsync(int id, bool isActive, CancellationToken ct = default)
    {
        var stage = await _uow.Repository<EducationalStage>().GetByIdAsync(id, ct);
        if (stage is null) return Result<StageResponse>.Failure(Error.NotFound("Educational stage"));
        stage.IsActive = isActive;
        _uow.Repository<EducationalStage>().Update(stage);
        await _uow.SaveChangesAsync(ct);
        return Result<StageResponse>.Success(ToResponse(stage));
    }
}

public sealed class GradeLevelService : IGradeLevelService
{
    private readonly IUnitOfWork _uow;
    public GradeLevelService(IUnitOfWork uow) => _uow = uow;

    private async Task<string> StageNameAsync(int stageId, CancellationToken ct)
    {
        var stage = await _uow.Repository<EducationalStage>().GetByIdAsync(stageId, ct);
        return stage?.Name ?? string.Empty;
    }

    private async Task<GradeLevelResponse> ToResponseAsync(GradeLevel g, CancellationToken ct) => new()
    {
        Id = g.Id,
        Name = g.Name,
        EducationalStageId = g.EducationalStageId,
        StageName = await StageNameAsync(g.EducationalStageId, ct),
        IsActive = g.IsActive
    };

    public async Task<Result<List<GradeLevelResponse>>> GetAllAsync(int? stageId = null, CancellationToken ct = default)
    {
        var grades = stageId is null
            ? await _uow.Repository<GradeLevel>().GetAllAsync(ct)
            : await _uow.Repository<GradeLevel>().FindAsync(g => g.EducationalStageId == stageId.Value, ct);
        var result = new List<GradeLevelResponse>();
        foreach (var g in grades.OrderBy(g => g.Name)) result.Add(await ToResponseAsync(g, ct));
        return Result<List<GradeLevelResponse>>.Success(result);
    }

    public async Task<Result<GradeLevelResponse>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var grade = await _uow.Repository<GradeLevel>().GetByIdAsync(id, ct);
        return grade is null
            ? Result<GradeLevelResponse>.Failure(Error.NotFound("Grade level"))
            : Result<GradeLevelResponse>.Success(await ToResponseAsync(grade, ct));
    }

    public async Task<Result<GradeLevelResponse>> CreateAsync(GradeLevelCreateDto dto, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dto.Name))
            return Result<GradeLevelResponse>.Failure(Error.Validation("Grade name is required."));
        var stage = await _uow.Repository<EducationalStage>().GetByIdAsync(dto.EducationalStageId, ct);
        if (stage is null) return Result<GradeLevelResponse>.Failure(Error.NotFound("Educational stage"));
        if (!stage.IsActive)
            return Result<GradeLevelResponse>.Failure(Error.Conflict("Cannot add a grade to a disabled stage."));
        if (await _uow.Repository<GradeLevel>().AnyAsync(
                g => g.EducationalStageId == dto.EducationalStageId && g.Name == dto.Name.Trim(), ct))
            return Result<GradeLevelResponse>.Failure(Error.Conflict(
                $"Grade '{dto.Name.Trim()}' already exists in stage '{stage.Name}'."));

        var grade = new GradeLevel { Name = dto.Name.Trim(), EducationalStageId = dto.EducationalStageId };
        await _uow.Repository<GradeLevel>().AddAsync(grade, ct);
        await _uow.SaveChangesAsync(ct);
        return Result<GradeLevelResponse>.Success(await ToResponseAsync(grade, ct));
    }

    public async Task<Result<GradeLevelResponse>> UpdateAsync(int id, GradeLevelCreateDto dto, CancellationToken ct = default)
    {
        var grade = await _uow.Repository<GradeLevel>().GetByIdAsync(id, ct);
        if (grade is null) return Result<GradeLevelResponse>.Failure(Error.NotFound("Grade level"));
        if (string.IsNullOrWhiteSpace(dto.Name))
            return Result<GradeLevelResponse>.Failure(Error.Validation("Grade name is required."));
        var stage = await _uow.Repository<EducationalStage>().GetByIdAsync(dto.EducationalStageId, ct);
        if (stage is null) return Result<GradeLevelResponse>.Failure(Error.NotFound("Educational stage"));
        if (await _uow.Repository<GradeLevel>().AnyAsync(
                g => g.EducationalStageId == dto.EducationalStageId && g.Name == dto.Name.Trim() && g.Id != id, ct))
            return Result<GradeLevelResponse>.Failure(Error.Conflict(
                $"Grade '{dto.Name.Trim()}' already exists in stage '{stage.Name}'."));
        grade.Name = dto.Name.Trim();
        grade.EducationalStageId = dto.EducationalStageId;
        _uow.Repository<GradeLevel>().Update(grade);
        await _uow.SaveChangesAsync(ct);
        return Result<GradeLevelResponse>.Success(await ToResponseAsync(grade, ct));
    }

    public async Task<Result<GradeLevelResponse>> SetActiveAsync(int id, bool isActive, CancellationToken ct = default)
    {
        var grade = await _uow.Repository<GradeLevel>().GetByIdAsync(id, ct);
        if (grade is null) return Result<GradeLevelResponse>.Failure(Error.NotFound("Grade level"));
        grade.IsActive = isActive;
        _uow.Repository<GradeLevel>().Update(grade);
        await _uow.SaveChangesAsync(ct);
        return Result<GradeLevelResponse>.Success(await ToResponseAsync(grade, ct));
    }
}

public sealed class SubjectService : ISubjectService
{
    private readonly IUnitOfWork _uow;
    public SubjectService(IUnitOfWork uow) => _uow = uow;

    private static SubjectResponse ToResponse(Subject s) => new() { Id = s.Id, Name = s.Name, IsActive = s.IsActive };

    public async Task<Result<List<SubjectResponse>>> GetAllAsync(CancellationToken ct = default)
    {
        var subjects = await _uow.Repository<Subject>().GetAllAsync(ct);
        return Result<List<SubjectResponse>>.Success(subjects.OrderBy(s => s.Name).Select(ToResponse).ToList());
    }

    public async Task<Result<SubjectResponse>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var subject = await _uow.Repository<Subject>().GetByIdAsync(id, ct);
        return subject is null
            ? Result<SubjectResponse>.Failure(Error.NotFound("Subject"))
            : Result<SubjectResponse>.Success(ToResponse(subject));
    }

    public async Task<Result<SubjectResponse>> CreateAsync(SubjectCreateDto dto, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(dto.Name))
            return Result<SubjectResponse>.Failure(Error.Validation("Subject name is required."));
        if (await _uow.Repository<Subject>().AnyAsync(s => s.Name == dto.Name.Trim(), ct))
            return Result<SubjectResponse>.Failure(Error.Conflict($"A subject named '{dto.Name.Trim()}' already exists."));
        var subject = new Subject { Name = dto.Name.Trim() };
        await _uow.Repository<Subject>().AddAsync(subject, ct);
        await _uow.SaveChangesAsync(ct);
        return Result<SubjectResponse>.Success(ToResponse(subject));
    }

    public async Task<Result<SubjectResponse>> UpdateAsync(int id, SubjectCreateDto dto, CancellationToken ct = default)
    {
        var subject = await _uow.Repository<Subject>().GetByIdAsync(id, ct);
        if (subject is null) return Result<SubjectResponse>.Failure(Error.NotFound("Subject"));
        if (string.IsNullOrWhiteSpace(dto.Name))
            return Result<SubjectResponse>.Failure(Error.Validation("Subject name is required."));
        if (await _uow.Repository<Subject>().AnyAsync(s => s.Name == dto.Name.Trim() && s.Id != id, ct))
            return Result<SubjectResponse>.Failure(Error.Conflict($"A subject named '{dto.Name.Trim()}' already exists."));
        subject.Name = dto.Name.Trim();
        _uow.Repository<Subject>().Update(subject);
        await _uow.SaveChangesAsync(ct);
        return Result<SubjectResponse>.Success(ToResponse(subject));
    }

    public async Task<Result<SubjectResponse>> SetActiveAsync(int id, bool isActive, CancellationToken ct = default)
    {
        var subject = await _uow.Repository<Subject>().GetByIdAsync(id, ct);
        if (subject is null) return Result<SubjectResponse>.Failure(Error.NotFound("Subject"));
        subject.IsActive = isActive;
        _uow.Repository<Subject>().Update(subject);
        await _uow.SaveChangesAsync(ct);
        return Result<SubjectResponse>.Success(ToResponse(subject));
    }
}

public sealed class GradeSubjectService : IGradeSubjectService
{
    private readonly IUnitOfWork _uow;
    public GradeSubjectService(IUnitOfWork uow) => _uow = uow;

    private async Task<GradeSubjectResponse> ToResponseAsync(GradeSubject gs, CancellationToken ct)
    {
        var subject = await _uow.Repository<Subject>().GetByIdAsync(gs.SubjectId, ct);
        var grade = await _uow.Repository<GradeLevel>().GetByIdAsync(gs.GradeLevelId, ct);
        var year = await _uow.Repository<AcademicYear>().GetByIdAsync(gs.AcademicYearId, ct);
        return new GradeSubjectResponse
        {
            Id = gs.Id,
            SubjectId = gs.SubjectId,
            SubjectName = subject?.Name ?? string.Empty,
            GradeLevelId = gs.GradeLevelId,
            GradeName = grade?.Name ?? string.Empty,
            AcademicYearId = gs.AcademicYearId,
            YearName = year?.Name ?? string.Empty
        };
    }

    public async Task<Result<List<GradeSubjectResponse>>> GetAllAsync(int? gradeLevelId = null, int? academicYearId = null, CancellationToken ct = default)
    {
        var all = await _uow.Repository<GradeSubject>().GetAllAsync(ct);
        var filtered = all.Where(gs =>
            (gradeLevelId is null || gs.GradeLevelId == gradeLevelId.Value) &&
            (academicYearId is null || gs.AcademicYearId == academicYearId.Value)).ToList();
        var result = new List<GradeSubjectResponse>();
        foreach (var gs in filtered) result.Add(await ToResponseAsync(gs, ct));
        return Result<List<GradeSubjectResponse>>.Success(result);
    }

    public async Task<Result<GradeSubjectResponse>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var gs = await _uow.Repository<GradeSubject>().GetByIdAsync(id, ct);
        return gs is null
            ? Result<GradeSubjectResponse>.Failure(Error.NotFound("Grade subject"))
            : Result<GradeSubjectResponse>.Success(await ToResponseAsync(gs, ct));
    }

    public async Task<Result<GradeSubjectResponse>> CreateAsync(GradeSubjectCreateDto dto, CancellationToken ct = default)
    {
        var subject = await _uow.Repository<Subject>().GetByIdAsync(dto.SubjectId, ct);
        if (subject is null) return Result<GradeSubjectResponse>.Failure(Error.NotFound("Subject"));
        if (!subject.IsActive) return Result<GradeSubjectResponse>.Failure(Error.Conflict("Cannot assign a disabled subject."));
        var grade = await _uow.Repository<GradeLevel>().GetByIdAsync(dto.GradeLevelId, ct);
        if (grade is null) return Result<GradeSubjectResponse>.Failure(Error.NotFound("Grade level"));
        if (!grade.IsActive) return Result<GradeSubjectResponse>.Failure(Error.Conflict("Cannot assign a subject to a disabled grade."));
        var stage = await _uow.Repository<EducationalStage>().GetByIdAsync(grade.EducationalStageId, ct);
        if (stage is not null && !stage.IsActive)
            return Result<GradeSubjectResponse>.Failure(Error.Conflict("Cannot assign a subject to a grade in a disabled stage."));
        var year = await _uow.Repository<AcademicYear>().GetByIdAsync(dto.AcademicYearId, ct);
        if (year is null) return Result<GradeSubjectResponse>.Failure(Error.NotFound("Academic year"));
        if (year.Status is AcademicYearStatus.Cancelled or AcademicYearStatus.Completed)
            return Result<GradeSubjectResponse>.Failure(Error.Conflict($"Cannot add subjects to a {year.Status} academic year."));
        if (await _uow.Repository<GradeSubject>().AnyAsync(gs =>
                gs.SubjectId == dto.SubjectId && gs.GradeLevelId == dto.GradeLevelId && gs.AcademicYearId == dto.AcademicYearId, ct))
            return Result<GradeSubjectResponse>.Failure(Error.Conflict(
                "This subject is already assigned to this grade in this academic year."));

        var gs = new GradeSubject { SubjectId = dto.SubjectId, GradeLevelId = dto.GradeLevelId, AcademicYearId = dto.AcademicYearId };
        await _uow.Repository<GradeSubject>().AddAsync(gs, ct);
        await _uow.SaveChangesAsync(ct);
        return Result<GradeSubjectResponse>.Success(await ToResponseAsync(gs, ct));
    }

    public async Task<Result> DeleteAsync(int id, CancellationToken ct = default)
    {
        var gs = await _uow.Repository<GradeSubject>().GetByIdAsync(id, ct);
        if (gs is null) return Result.Failure(Error.NotFound("Grade subject"));
        var hasLinks =
            await _uow.Repository<TeachingAssignment>().AnyAsync(a => a.GradeSubjectId == id, ct) ||
            await _uow.Repository<Assessment>().AnyAsync(a => a.GradeSubjectId == id, ct) ||
            await _uow.Repository<TimetableEntry>().AnyAsync(t => t.GradeSubjectId == id, ct);
        if (hasLinks)
            return Result.Failure(Error.Conflict("Cannot remove a subject that has assignments, assessments or timetable entries."));
        _uow.Repository<GradeSubject>().Remove(gs);
        await _uow.SaveChangesAsync(ct);
        return Result.Success();
    }
}
