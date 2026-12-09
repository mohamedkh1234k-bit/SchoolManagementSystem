namespace School.Domain.Entities;

/// <summary>
/// One-time password-reset token. The token value is a random string that
/// is never returned by the API: production must email it to the user as a
/// reset link. A token is valid for 1 hour and becomes unusable once used.
/// </summary>
public class PasswordResetToken : BaseEntity
{
    public int UserId { get; set; }
    public AppUser User { get; set; } = null!;
    public string Token { get; set; } = string.Empty;
    public DateTime ExpiresAt { get; set; }
    public DateTime? UsedAt { get; set; }
}
