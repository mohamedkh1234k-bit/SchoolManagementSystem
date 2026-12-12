using System.Diagnostics;
using System.Security.Claims;

namespace School.API.Middleware;

/// <summary>
/// Logs every request with a correlation id (also returned as the
/// X-Correlation-Id response header), method, path, status code, duration
/// and the authenticated user id/role when present. Requests slower than
/// 500 ms are logged as warnings so performance problems are visible in
/// the log file. Query strings and bodies are never logged (they can
/// contain personal data).
/// </summary>
public sealed class RequestLoggingMiddleware
{
    private const long SlowRequestThresholdMs = 500;

    private readonly RequestDelegate _next;
    private readonly ILogger<RequestLoggingMiddleware> _logger;

    public RequestLoggingMiddleware(RequestDelegate next, ILogger<RequestLoggingMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        var correlationId = context.Request.Headers.TryGetValue("X-Correlation-Id", out var incoming)
                            && !string.IsNullOrWhiteSpace(incoming)
            ? incoming.ToString()
            : Guid.NewGuid().ToString("N")[..12];

        context.Items["CorrelationId"] = correlationId;
        context.Response.OnStarting(() =>
        {
            context.Response.Headers["X-Correlation-Id"] = correlationId;
            return Task.CompletedTask;
        });

        var stopwatch = Stopwatch.StartNew();
        try
        {
            await _next(context);
        }
        finally
        {
            stopwatch.Stop();
            var userId = context.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "anonymous";
            var role = context.User.FindFirstValue(ClaimTypes.Role) ?? "-";
            var elapsed = stopwatch.ElapsedMilliseconds;

            if (elapsed >= SlowRequestThresholdMs)
            {
                _logger.LogWarning(
                    "SLOW {CorrelationId} {Method} {Path} -> {StatusCode} in {ElapsedMs} ms (user {UserId}, role {Role})",
                    correlationId, context.Request.Method, context.Request.Path,
                    context.Response.StatusCode, elapsed, userId, role);
            }
            else
            {
                _logger.LogInformation(
                    "{CorrelationId} {Method} {Path} -> {StatusCode} in {ElapsedMs} ms (user {UserId}, role {Role})",
                    correlationId, context.Request.Method, context.Request.Path,
                    context.Response.StatusCode, elapsed, userId, role);
            }
        }
    }
}
