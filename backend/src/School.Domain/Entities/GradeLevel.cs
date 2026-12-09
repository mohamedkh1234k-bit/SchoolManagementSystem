namespace School.Domain.Entities;

public class GradeLevel : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public int EducationalStageId { get; set; }
    public EducationalStage EducationalStage { get; set; } = null!;
    public bool IsActive { get; set; } = true;

    public ICollection<GradeSubject> GradeSubjects { get; set; } = new List<GradeSubject>();
    public ICollection<SchoolClass> Classes { get; set; } = new List<SchoolClass>();
}
