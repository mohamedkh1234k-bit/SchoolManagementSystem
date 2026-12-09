namespace School.Domain.Entities;

/// <summary>Many-to-many link between Student and Parent, with contact preferences.</summary>
public class StudentParent : BaseEntity
{
    public int StudentId { get; set; }
    public Student Student { get; set; } = null!;
    public int ParentId { get; set; }
    public Parent Parent { get; set; } = null!;
    public string RelationshipType { get; set; } = "Parent";
    public bool IsPrimaryContact { get; set; }
    public bool CanReceiveNotifications { get; set; } = true;
}
