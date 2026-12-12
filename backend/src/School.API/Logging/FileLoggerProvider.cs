using System.Collections.Concurrent;

namespace School.API.Logging;

/// <summary>
/// Minimal built-in file logger (no external packages): appends one line per
/// log event to a daily file under the configured directory, e.g.
/// logs/school-20261212.log. Thread-safe; failures to write are swallowed so
/// logging can never break a request.
/// </summary>
public sealed class FileLoggerProvider : ILoggerProvider
{
    private readonly string _directory;
    private readonly LogLevel _minimumLevel;
    private readonly ConcurrentDictionary<string, FileLogger> _loggers = new();
    private readonly object _writeLock = new();

    public FileLoggerProvider(IConfiguration configuration, IHostEnvironment environment)
    {
        var configured = configuration["Logging:File:Directory"] ?? "logs";
        _directory = Path.IsPathRooted(configured)
            ? configured
            : Path.Combine(environment.ContentRootPath, configured);
        _minimumLevel = Enum.TryParse<LogLevel>(configuration["Logging:File:MinimumLevel"], out var level)
            ? level
            : LogLevel.Information;
    }

    public ILogger CreateLogger(string categoryName) =>
        _loggers.GetOrAdd(categoryName, name => new FileLogger(name, _minimumLevel, WriteLine));

    private void WriteLine(string line)
    {
        try
        {
            lock (_writeLock)
            {
                Directory.CreateDirectory(_directory);
                var path = Path.Combine(_directory, $"school-{DateTime.UtcNow:yyyyMMdd}.log");
                File.AppendAllText(path, line + Environment.NewLine);
            }
        }
        catch
        {
            // Logging must never take the application down.
        }
    }

    public void Dispose() { }

    private sealed class FileLogger : ILogger
    {
        private readonly string _category;
        private readonly LogLevel _minimumLevel;
        private readonly Action<string> _write;

        public FileLogger(string category, LogLevel minimumLevel, Action<string> write)
        {
            _category = category;
            _minimumLevel = minimumLevel;
            _write = write;
        }

        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => logLevel >= _minimumLevel && logLevel != LogLevel.None;

        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception,
            Func<TState, Exception?, string> formatter)
        {
            if (!IsEnabled(logLevel)) return;
            var line = $"{DateTime.UtcNow:yyyy-MM-dd HH:mm:ss.fff}Z [{logLevel}] {_category}: {formatter(state, exception)}";
            if (exception is not null)
                line += Environment.NewLine + exception;
            _write(line);
        }
    }
}
