namespace School.Domain.Entities;

/// <summary>Base class for every aggregate root / entity: surrogate key + audit stamp.</summary>
public abstract class BaseEntity
{
    public int Id { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
