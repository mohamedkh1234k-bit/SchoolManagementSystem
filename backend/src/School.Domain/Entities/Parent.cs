namespace School.Domain.Entities;

public class Parent : BaseEntity
{
    public string FullName { get; set; } = string.Empty;
    public string PhoneNumber { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;

    public ICollection<StudentParent> StudentParents { get; set; } = new List<StudentParent>();
    public ICollection<Notification> Notifications { get; set; } = new List<Notification>();
}
