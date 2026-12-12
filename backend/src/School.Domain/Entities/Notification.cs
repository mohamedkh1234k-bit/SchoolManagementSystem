namespace School.Domain.Entities;

/// <summary>A notification delivered to a parent about one student. Absence
/// notifications are created automatically when attendance is saved Absent.</summary>
public class Notification : BaseEntity
{
    public int ParentId { get; set; }
    public Parent Parent { get; set; } = null!;
    public int StudentId { get; set; }
    public Student Student { get; set; } = null!;
    public NotificationType Type { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public bool IsRead { get; set; }
    // CreatedAt is inherited from BaseEntity.
}
