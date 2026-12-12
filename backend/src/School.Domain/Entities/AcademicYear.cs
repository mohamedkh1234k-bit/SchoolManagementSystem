namespace School.Domain.Entities;

public class AcademicYear : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public AcademicYearStatus Status { get; set; } = AcademicYearStatus.Planned;

    public ICollection<GradeSubject> GradeSubjects { get; set; } = new List<GradeSubject>();
    public ICollection<SchoolClass> Classes { get; set; } = new List<SchoolClass>();
    public ICollection<StudentEnrollment> Enrollments { get; set; } = new List<StudentEnrollment>();
    public ICollection<Announcement> Announcements { get; set; } = new List<Announcement>();
    public ICollection<Fee> Fees { get; set; } = new List<Fee>();
}
