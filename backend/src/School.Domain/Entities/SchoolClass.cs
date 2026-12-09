namespace School.Domain.Entities;

/// <summary>A class (e.g. "1A") belongs to exactly one GradeLevel and one AcademicYear.</summary>
public class SchoolClass : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public int Capacity { get; set; }
    public int AcademicYearId { get; set; }
    public AcademicYear AcademicYear { get; set; } = null!;
    public int GradeLevelId { get; set; }
    public GradeLevel GradeLevel { get; set; } = null!;
    public bool IsActive { get; set; } = true;

    public ICollection<StudentEnrollment> Enrollments { get; set; } = new List<StudentEnrollment>();
    public ICollection<TeachingAssignment> TeachingAssignments { get; set; } = new List<TeachingAssignment>();
    public ICollection<Assessment> Assessments { get; set; } = new List<Assessment>();
    public ICollection<TimetableEntry> TimetableEntries { get; set; } = new List<TimetableEntry>();
}
