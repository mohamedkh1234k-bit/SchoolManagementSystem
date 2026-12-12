using System.Net;
using System.Text.Json;

namespace School.API.Middleware;

/// <summary>
/// Catches unhandled exceptions and returns the same Result-style JSON
/// shape the services use, so the frontend always gets a predictable body.
/// </summary>
public sealed class ExceptionMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<ExceptionMiddleware> _logger;
    private readonly IHostEnvironment _environment;

    public ExceptionMiddleware(RequestDelegate next, ILogger<ExceptionMiddleware> logger, IHostEnvironment environment)
    {
        _next = next;
        _logger = logger;
        _environment = environment;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (Exception ex)
        {
            var correlationId = context.Items.TryGetValue("CorrelationId", out var id) ? id?.ToString() : null;
            _logger.LogError(ex, "Unhandled exception {CorrelationId} while handling {Method} {Path}",
                correlationId, context.Request.Method, context.Request.Path);
            context.Response.StatusCode = (int)HttpStatusCode.InternalServerError;
            context.Response.ContentType = "application/json";
            var message = _environment.IsDevelopment()
                ? ex.Message
                : "An unexpected error occurred. Please try again later.";
            var body = new
            {
                isSuccess = false,
                data = (object?)null,
                error = new { code = "Unexpected", message },
                traceId = correlationId
            };
            await context.Response.WriteAsync(JsonSerializer.Serialize(body));
        }
    }
}
