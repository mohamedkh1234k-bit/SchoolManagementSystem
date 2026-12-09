namespace School.Domain.Entities;

public class EducationalStage : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;

    public ICollection<GradeLevel> GradeLevels { get; set; } = new List<GradeLevel>();
}
