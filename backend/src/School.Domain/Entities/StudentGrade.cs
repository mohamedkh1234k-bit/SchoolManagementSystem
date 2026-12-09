namespace School.Domain.Entities;

public class StudentGrade : BaseEntity
{
    public int AssessmentId { get; set; }
    public Assessment Assessment { get; set; } = null!;
    public int StudentEnrollmentId { get; set; }
    public StudentEnrollment StudentEnrollment { get; set; } = null!;
    public decimal Score { get; set; }
    public string? Notes { get; set; }
}
