namespace School.Domain.Entities;

/// <summary>Who teaches what (GradeSubject) to which class, and when.</summary>
public class TeachingAssignment : BaseEntity
{
    public int TeacherId { get; set; }
    public Teacher Teacher { get; set; } = null!;
    public int ClassId { get; set; }
    public SchoolClass Class { get; set; } = null!;
    public int GradeSubjectId { get; set; }
    public GradeSubject GradeSubject { get; set; } = null!;
    public DateTime AssignedDate { get; set; } = DateTime.UtcNow;
    public DateTime? EndDate { get; set; }
    public bool IsActive { get; set; } = true;
}
