namespace School.Domain.Entities;

public class Attendance : BaseEntity
{
    public int StudentEnrollmentId { get; set; }
    public StudentEnrollment StudentEnrollment { get; set; } = null!;
    public DateTime Date { get; set; }
    public AttendanceStatus Status { get; set; }
    public string? Notes { get; set; }
    public int RecordedByTeacherId { get; set; }
    public Teacher RecordedByTeacher { get; set; } = null!;
}
