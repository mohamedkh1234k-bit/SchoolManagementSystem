namespace School.Application.DTOs;

public sealed class NotificationResponse
{
    public int Id { get; set; }
    public int ParentId { get; set; }
    public string ParentName { get; set; } = string.Empty;
    public int StudentId { get; set; }
    public string StudentName { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public bool IsRead { get; set; }
    public DateTime CreatedAt { get; set; }
}
