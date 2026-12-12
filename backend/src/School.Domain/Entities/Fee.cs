namespace School.Domain.Entities;

/// <summary>A fee charged to one student for one academic year (for example
/// tuition). Payments are separate rows so partial payment history is kept.</summary>
public class Fee : BaseEntity
{
    public int StudentId { get; set; }
    public Student Student { get; set; } = null!;
    public int AcademicYearId { get; set; }
    public AcademicYear AcademicYear { get; set; } = null!;
    public string Title { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public DateTime DueDate { get; set; }
    public string? Notes { get; set; }
    public bool IsActive { get; set; } = true;

    public ICollection<Payment> Payments { get; set; } = new List<Payment>();
}
