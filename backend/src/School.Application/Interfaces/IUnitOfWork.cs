namespace School.Application.Interfaces;

/// <summary>One DbContext behind every repository; SaveChangesAsync commits
/// a whole business operation atomically.</summary>
public interface IUnitOfWork
{
    IRepository<T> Repository<T>() where T : class;
    Task<int> SaveChangesAsync(CancellationToken ct = default);
}
