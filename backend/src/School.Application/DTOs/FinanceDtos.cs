namespace School.Application.DTOs;

public sealed class FeeCreateDto
{
    public int StudentId { get; set; }
    public int AcademicYearId { get; set; }
    public string Title { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public DateTime DueDate { get; set; }
    public string? Notes { get; set; }
}

public sealed class FeeUpdateDto
{
    public int StudentId { get; set; }
    public int AcademicYearId { get; set; }
    public string Title { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public DateTime DueDate { get; set; }
    public string? Notes { get; set; }
    public bool IsActive { get; set; } = true;
}

/// <summary>Fee with derived payment totals. Status is Paid, Partial, Unpaid,
/// or Overdue (due date passed and money is still remaining).</summary>
public sealed class FeeResponse
{
    public int Id { get; set; }
    public int StudentId { get; set; }
    public string StudentName { get; set; } = string.Empty;
    public int AcademicYearId { get; set; }
    public string AcademicYearName { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal Remaining { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime DueDate { get; set; }
    public string? Notes { get; set; }
    public bool IsActive { get; set; }
    public List<PaymentResponse> Payments { get; set; } = new();
    public DateTime CreatedAt { get; set; }
}

public sealed class PaymentCreateDto
{
    public int FeeId { get; set; }
    public decimal Amount { get; set; }
    public DateTime PaymentDate { get; set; }
    public string Method { get; set; } = "Cash";
    public string? Reference { get; set; }
    public string? Notes { get; set; }
}

public sealed class PaymentResponse
{
    public int Id { get; set; }
    public int FeeId { get; set; }
    public string FeeTitle { get; set; } = string.Empty;
    public int StudentId { get; set; }
    public string StudentName { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public DateTime PaymentDate { get; set; }
    public string Method { get; set; } = string.Empty;
    public string? Reference { get; set; }
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; }
}

/// <summary>GET /api/reports/fees: school-wide fee totals plus overdue fees.</summary>
public sealed class FeesReportDto
{
    public decimal TotalDue { get; set; }
    public decimal TotalCollected { get; set; }
    public decimal Outstanding { get; set; }
    public int TotalFees { get; set; }
    public int PaidCount { get; set; }
    public int PartialCount { get; set; }
    public int UnpaidCount { get; set; }
    public int OverdueCount { get; set; }
    public List<FeeResponse> OverdueFees { get; set; } = new();
}

public sealed class ClassStudentCountDto
{
    public int ClassId { get; set; }
    public string ClassName { get; set; } = string.Empty;
    public string GradeLevelName { get; set; } = string.Empty;
    public string StageName { get; set; } = string.Empty;
    public int ActiveStudents { get; set; }
}

public sealed class StageStudentCountDto
{
    public int StageId { get; set; }
    public string StageName { get; set; } = string.Empty;
    public int ActiveStudents { get; set; }
}

/// <summary>GET /api/reports/students: active student totals per class/stage.</summary>
public sealed class StudentsReportDto
{
    public int TotalActiveStudents { get; set; }
    public int EnrolledActiveStudents { get; set; }
    public int UnenrolledActiveStudents { get; set; }
    public List<ClassStudentCountDto> Classes { get; set; } = new();
    public List<StageStudentCountDto> Stages { get; set; } = new();
}

public sealed class SubjectResultDto
{
    public int SubjectId { get; set; }
    public string SubjectName { get; set; } = string.Empty;
    public double AveragePercentage { get; set; }
    public string LetterGrade { get; set; } = string.Empty;
    public int AssessmentCount { get; set; }
}

/// <summary>GET /api/reports/results?studentId=: calculated result per subject
/// plus the overall percentage and letter grade.</summary>
public sealed class StudentResultsDto
{
    public int StudentId { get; set; }
    public string StudentName { get; set; } = string.Empty;
    public List<SubjectResultDto> Subjects { get; set; } = new();
    public double OverallPercentage { get; set; }
    public string LetterGrade { get; set; } = string.Empty;
    public int AssessmentCount { get; set; }
}
