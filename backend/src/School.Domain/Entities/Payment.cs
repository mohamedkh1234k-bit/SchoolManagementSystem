namespace School.Domain.Entities;

/// <summary>One payment recorded against a fee. A fee can have many payments;
/// the service prevents paying more than the remaining balance.</summary>
public class Payment : BaseEntity
{
    public int FeeId { get; set; }
    public Fee Fee { get; set; } = null!;
    public decimal Amount { get; set; }
    public DateTime PaymentDate { get; set; }
    public PaymentMethod Method { get; set; } = PaymentMethod.Cash;
    public string? Reference { get; set; }
    public string? Notes { get; set; }
}
