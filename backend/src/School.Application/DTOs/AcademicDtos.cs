namespace School.Application.DTOs;

public sealed class AcademicYearCreateDto
{
    public string Name { get; set; } = string.Empty;
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
}

public sealed class AcademicYearUpdateDto
{
    public string Name { get; set; } = string.Empty;
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public string Status { get; set; } = "Planned";
}

public sealed class AcademicYearResponse
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public string Status { get; set; } = string.Empty;
}

public sealed class StageCreateDto
{
    public string Name { get; set; } = string.Empty;
}

public sealed class StageResponse
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public bool IsActive { get; set; }
}

public sealed class GradeLevelCreateDto
{
    public string Name { get; set; } = string.Empty;
    public int EducationalStageId { get; set; }
}

public sealed class GradeLevelResponse
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int EducationalStageId { get; set; }
    public string StageName { get; set; } = string.Empty;
    public bool IsActive { get; set; }
}

public sealed class SubjectCreateDto
{
    public string Name { get; set; } = string.Empty;
}

public sealed class SubjectResponse
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public bool IsActive { get; set; }
}

public sealed class GradeSubjectCreateDto
{
    public int SubjectId { get; set; }
    public int GradeLevelId { get; set; }
    public int AcademicYearId { get; set; }
}

public sealed class GradeSubjectResponse
{
    public int Id { get; set; }
    public int SubjectId { get; set; }
    public string SubjectName { get; set; } = string.Empty;
    public int GradeLevelId { get; set; }
    public string GradeName { get; set; } = string.Empty;
    public int AcademicYearId { get; set; }
    public string YearName { get; set; } = string.Empty;
}
