namespace School.Application.DTOs;

public sealed class ClassCreateDto
{
    public string Name { get; set; } = string.Empty;
    public int Capacity { get; set; }
    public int AcademicYearId { get; set; }
    public int GradeLevelId { get; set; }
}

public sealed class ClassResponse
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int Capacity { get; set; }
    public int AcademicYearId { get; set; }
    public string YearName { get; set; } = string.Empty;
    public int GradeLevelId { get; set; }
    public string GradeName { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public int EnrolledCount { get; set; }
}

public sealed class EnrollmentCreateDto
{
    public int StudentId { get; set; }
    public int ClassId { get; set; }
    public int AcademicYearId { get; set; }
}

public sealed class EnrollmentResponse
{
    public int Id { get; set; }
    public int StudentId { get; set; }
    public string StudentName { get; set; } = string.Empty;
    public int ClassId { get; set; }
    public string ClassName { get; set; } = string.Empty;
    public int AcademicYearId { get; set; }
    public DateTime EnrollmentDate { get; set; }
    public string Status { get; set; } = string.Empty;
}

public sealed class TransferDto
{
    public int NewClassId { get; set; }
}

public sealed class AssignmentCreateDto
{
    public int TeacherId { get; set; }
    public int ClassId { get; set; }
    public int GradeSubjectId { get; set; }
}

public sealed class AssignmentResponse
{
    public int Id { get; set; }
    public int TeacherId { get; set; }
    public string TeacherName { get; set; } = string.Empty;
    public int ClassId { get; set; }
    public string ClassName { get; set; } = string.Empty;
    public int GradeSubjectId { get; set; }
    public string SubjectName { get; set; } = string.Empty;
    public DateTime AssignedDate { get; set; }
    public DateTime? EndDate { get; set; }
    public bool IsActive { get; set; }
}

public sealed class TimetableCreateDto
{
    public int ClassId { get; set; }
    public int GradeSubjectId { get; set; }
    public int TeacherId { get; set; }
    public int DayOfWeek { get; set; }
    public TimeSpan StartTime { get; set; }
    public TimeSpan EndTime { get; set; }
    public string? Room { get; set; }
}

public sealed class TimetableResponse
{
    public int Id { get; set; }
    public int ClassId { get; set; }
    public string ClassName { get; set; } = string.Empty;
    public int GradeSubjectId { get; set; }
    public string SubjectName { get; set; } = string.Empty;
    public int TeacherId { get; set; }
    public string TeacherName { get; set; } = string.Empty;
    public string DayOfWeek { get; set; } = string.Empty;
    public TimeSpan StartTime { get; set; }
    public TimeSpan EndTime { get; set; }
    public string? Room { get; set; }
}
