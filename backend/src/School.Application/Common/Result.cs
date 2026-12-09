namespace School.Application.Common;

/// <summary>Non-generic result: success or a structured <see cref="Error"/>.</summary>
public class Result
{
    public bool IsSuccess { get; }
    public Error? Error { get; }

    protected Result(bool isSuccess, Error? error)
    {
        IsSuccess = isSuccess;
        Error = error;
    }

    public static Result Success() => new(true, null);
    public static Result Failure(Error error) => new(false, error);
    public static Result Failure(string code, string message) => new(false, new Error(code, message));
}

/// <summary>Generic result carrying a payload on success.</summary>
public class Result<T> : Result
{
    public T? Data { get; }

    private Result(bool isSuccess, T? data, Error? error) : base(isSuccess, error)
    {
        Data = data;
    }

    public static Result<T> Success(T data) => new(true, data, null);
    public static new Result<T> Failure(Error error) => new(false, default, error);
    public static new Result<T> Failure(string code, string message) => new(false, default, new Error(code, message));
}
