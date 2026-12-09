namespace School.Domain.Entities;

public class TimetableEntry : BaseEntity
{
    public int ClassId { get; set; }
    public SchoolClass Class { get; set; } = null!;
    public int GradeSubjectId { get; set; }
    public GradeSubject GradeSubject { get; set; } = null!;
    public int TeacherId { get; set; }
    public Teacher Teacher { get; set; } = null!;
    public DayOfWeek DayOfWeek { get; set; }
    public TimeSpan StartTime { get; set; }
    public TimeSpan EndTime { get; set; }
    public string? Room { get; set; }
}
