namespace School.Domain.Entities;

public class Assessment : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public int GradeSubjectId { get; set; }
    public GradeSubject GradeSubject { get; set; } = null!;
    public int ClassId { get; set; }
    public SchoolClass Class { get; set; } = null!;
    public DateTime AssessmentDate { get; set; }
    public decimal MaxScore { get; set; }

    public ICollection<StudentGrade> Grades { get; set; } = new List<StudentGrade>();
}
