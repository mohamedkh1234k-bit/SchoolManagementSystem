using School.Domain.Entities;

namespace School.Application.Interfaces;

public interface IJwtTokenService
{
    string GenerateToken(AppUser user);
}

public interface IPasswordHasher
{
    string Hash(string password);
    bool Verify(string password, string hash);
}
