namespace School.Application.Common;

/// <summary>Structured business error. Services return these; they never throw for business-rule failures.</summary>
public sealed class Error
{
    public string Code { get; }
    public string Message { get; }

    public Error(string code, string message)
    {
        Code = code;
        Message = message;
    }

    public static Error NotFound(string what) => new("NotFound", $"{what} not found.");
    public static Error Validation(string message) => new("Validation", message);
    public static Error Conflict(string message) => new("Conflict", message);
    public static Error Forbidden(string message) => new("Forbidden", message);
    public static Error Unauthorized(string message) => new("Unauthorized", message);
    public static Error Business(string message) => new("Business", message);
    public static Error Unexpected(string message) => new("Unexpected", message);
}
