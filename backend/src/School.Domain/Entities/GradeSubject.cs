namespace School.Domain.Entities;

/// <summary>Links a Subject to a GradeLevel for one AcademicYear.
/// A subject is not taught to every grade, and the mix can change every year.</summary>
public class GradeSubject : BaseEntity
{
    public int SubjectId { get; set; }
    public Subject Subject { get; set; } = null!;
    public int GradeLevelId { get; set; }
    public GradeLevel GradeLevel { get; set; } = null!;
    public int AcademicYearId { get; set; }
    public AcademicYear AcademicYear { get; set; } = null!;

    public ICollection<TeachingAssignment> TeachingAssignments { get; set; } = new List<TeachingAssignment>();
    public ICollection<Assessment> Assessments { get; set; } = new List<Assessment>();
    public ICollection<TimetableEntry> TimetableEntries { get; set; } = new List<TimetableEntry>();
}
