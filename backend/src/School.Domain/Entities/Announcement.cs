namespace School.Domain.Entities;

public class Announcement : BaseEntity
{
    public string Title { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public AnnouncementAudience Audience { get; set; } = AnnouncementAudience.All;
    public int? AcademicYearId { get; set; }
    public AcademicYear? AcademicYear { get; set; }
}
