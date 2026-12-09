namespace School.Domain.Entities;

/// <summary>
/// One row per student per class per year. History is kept: transferring a
/// student marks the old row Transferred and opens a new Active row.
/// </summary>
public class StudentEnrollment : BaseEntity
{
    public int StudentId { get; set; }
    public Student Student { get; set; } = null!;
    public int ClassId { get; set; }
    public SchoolClass Class { get; set; } = null!;
    public int AcademicYearId { get; set; }
    public AcademicYear AcademicYear { get; set; } = null!;
    public DateTime EnrollmentDate { get; set; } = DateTime.UtcNow;
    public EnrollmentStatus Status { get; set; } = EnrollmentStatus.Active;

    public ICollection<Attendance> Attendances { get; set; } = new List<Attendance>();
    public ICollection<StudentGrade> Grades { get; set; } = new List<StudentGrade>();
}
