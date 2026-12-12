namespace School.Domain.Entities;

public class Student : BaseEntity
{
    public string FullName { get; set; } = string.Empty;
    public DateTime DateOfBirth { get; set; }
    public Gender Gender { get; set; }
    public string Address { get; set; } = string.Empty;
    public string PhoneNumber { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;

    public ICollection<StudentEnrollment> Enrollments { get; set; } = new List<StudentEnrollment>();
    public ICollection<StudentParent> StudentParents { get; set; } = new List<StudentParent>();
    public ICollection<Fee> Fees { get; set; } = new List<Fee>();
    public ICollection<Notification> Notifications { get; set; } = new List<Notification>();
}
