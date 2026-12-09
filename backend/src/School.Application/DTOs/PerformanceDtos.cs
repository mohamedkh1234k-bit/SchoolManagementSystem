namespace School.Application.DTOs;

public sealed class AttendanceCreateDto
{
    public int StudentEnrollmentId { get; set; }
    public DateTime Date { get; set; }
    public string Status { get; set; } = "Present";
    public string? Notes { get; set; }
    /// <summary>Only used when an Admin records attendance. Teachers always record as themselves.</summary>
    public int? RecordedByTeacherId { get; set; }
}

public sealed class AttendanceItemDto
{
    public int StudentEnrollmentId { get; set; }
    public string Status { get; set; } = "Present";
    public string? Notes { get; set; }
}

public sealed class BulkAttendanceDto
{
    public int ClassId { get; set; }
    public DateTime Date { get; set; }
    public List<AttendanceItemDto> Items { get; set; } = new();
    /// <summary>Only used when an Admin records attendance. Teachers always record as themselves.</summary>
    public int? RecordedByTeacherId { get; set; }
}

public sealed class AttendanceResponse
{
    public int Id { get; set; }
    public int StudentEnrollmentId { get; set; }
    public string StudentName { get; set; } = string.Empty;
    public DateTime Date { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public string RecordedBy { get; set; } = string.Empty;
}

public sealed class AssessmentCreateDto
{
    public string Name { get; set; } = string.Empty;
    public int GradeSubjectId { get; set; }
    public int ClassId { get; set; }
    public DateTime AssessmentDate { get; set; }
    public decimal MaxScore { get; set; }
}

public sealed class AssessmentResponse
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int GradeSubjectId { get; set; }
    public string SubjectName { get; set; } = string.Empty;
    public int ClassId { get; set; }
    public string ClassName { get; set; } = string.Empty;
    public DateTime AssessmentDate { get; set; }
    public decimal MaxScore { get; set; }
}

public sealed class GradeCreateDto
{
    public int AssessmentId { get; set; }
    public int StudentEnrollmentId { get; set; }
    public decimal Score { get; set; }
    public string? Notes { get; set; }
}

public sealed class UpdateGradeDto
{
    public decimal Score { get; set; }
    public string? Notes { get; set; }
}

public sealed class GradeResponse
{
    public int Id { get; set; }
    public int AssessmentId { get; set; }
    public string AssessmentName { get; set; } = string.Empty;
    public int StudentEnrollmentId { get; set; }
    public string StudentName { get; set; } = string.Empty;
    public decimal Score { get; set; }
    public decimal MaxScore { get; set; }
    public string? Notes { get; set; }
}

public sealed class AnnouncementCreateDto
{
    public string Title { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public string Audience { get; set; } = "All";
    public int? AcademicYearId { get; set; }
}

public sealed class AnnouncementResponse
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public string Audience { get; set; } = string.Empty;
    public int? AcademicYearId { get; set; }
    public DateTime CreatedAt { get; set; }
}

/// <summary>One row of GET /api/reports/attendance: attendance totals for one class.
/// AttendanceRate is null when the class has no attendance records yet.</summary>
public sealed class AttendanceReportRowDto
{
    public int ClassId { get; set; }
    public string ClassName { get; set; } = string.Empty;
    public int TotalRecords { get; set; }
    public int Present { get; set; }
    public int Absent { get; set; }
    public int Late { get; set; }
    public int Excused { get; set; }
    public double? AttendanceRate { get; set; }
}

/// <summary>One row of GET /api/reports/grades: grade totals for one subject.
/// AverageScore is null when the subject has no grades yet; MaxScore is null
/// when the subject has no assessments yet.</summary>
public sealed class GradesReportRowDto
{
    public int SubjectId { get; set; }
    public string SubjectName { get; set; } = string.Empty;
    public int GradesCount { get; set; }
    public double? AverageScore { get; set; }
    public decimal? MaxScore { get; set; }
}
