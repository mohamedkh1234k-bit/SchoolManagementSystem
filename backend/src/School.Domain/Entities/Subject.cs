namespace School.Domain.Entities;

public class Subject : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;

    public ICollection<GradeSubject> GradeSubjects { get; set; } = new List<GradeSubject>();
}
