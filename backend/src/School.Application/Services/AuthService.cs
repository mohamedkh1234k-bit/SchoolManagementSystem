using School.Application.Common;
using School.Application.DTOs;
using School.Application.Interfaces;
using School.Domain;
using School.Domain.Entities;

namespace School.Application.Services;

public sealed class AuthService : IAuthService
{
    private readonly IUnitOfWork _uow;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IJwtTokenService _jwtTokenService;

    public AuthService(IUnitOfWork uow, IPasswordHasher passwordHasher, IJwtTokenService jwtTokenService)
    {
        _uow = uow;
        _passwordHasher = passwordHasher;
        _jwtTokenService = jwtTokenService;
    }

    private static UserResponse ToResponse(AppUser u) => new()
    {
        Id = u.Id,
        FullName = u.FullName,
        Email = u.Email,
        Role = u.Role.ToString(),
        LinkedStudentId = u.LinkedStudentId,
        LinkedTeacherId = u.LinkedTeacherId,
        LinkedParentId = u.LinkedParentId,
        IsActive = u.IsActive
    };

    public async Task<Result<LoginResponse>> LoginAsync(LoginRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Password))
            return Result<LoginResponse>.Failure(Error.Validation("Email and password are required."));
        var user = await _uow.Repository<AppUser>()
            .FirstOrDefaultAsync(u => u.Email == request.Email.Trim().ToLowerInvariant(), ct);
        if (user is null || !_passwordHasher.Verify(request.Password, user.PasswordHash))
            return Result<LoginResponse>.Failure(Error.Unauthorized("Invalid email or password."));
        if (!user.IsActive)
            return Result<LoginResponse>.Failure(Error.Unauthorized("This account is disabled."));
        return Result<LoginResponse>.Success(new LoginResponse
        {
            Token = _jwtTokenService.GenerateToken(user),
            Role = user.Role.ToString(),
            FullName = user.FullName,
            Email = user.Email,
            LinkedStudentId = user.LinkedStudentId,
            LinkedTeacherId = user.LinkedTeacherId,
            LinkedParentId = user.LinkedParentId
        });
    }

    public async Task<Result<UserResponse>> RegisterAsync(RegisterRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.FullName))
            return Result<UserResponse>.Failure(Error.Validation("Full name is required."));
        if (string.IsNullOrWhiteSpace(request.Email) || !request.Email.Contains('@'))
            return Result<UserResponse>.Failure(Error.Validation("A valid email is required."));
        if (string.IsNullOrWhiteSpace(request.Password) || request.Password.Length < 8)
            return Result<UserResponse>.Failure(Error.Validation("Password must be at least 8 characters."));
        if (!Enum.TryParse<UserRole>(request.Role, true, out var role))
            return Result<UserResponse>.Failure(Error.Validation($"Unknown role '{request.Role}'."));
        if (await _uow.Repository<AppUser>().AnyAsync(u => u.Email == request.Email.Trim().ToLowerInvariant(), ct))
            return Result<UserResponse>.Failure(Error.Conflict($"An account with email '{request.Email.Trim()}' already exists."));

        // A linked profile must really exist, and must match the role.
        if (request.LinkedStudentId is not null)
        {
            if (role != UserRole.Student)
                return Result<UserResponse>.Failure(Error.Validation("LinkedStudentId is only valid for Student accounts."));
            if (await _uow.Repository<Student>().GetByIdAsync(request.LinkedStudentId.Value, ct) is null)
                return Result<UserResponse>.Failure(Error.NotFound("Linked student"));
        }
        if (request.LinkedTeacherId is not null)
        {
            if (role != UserRole.Teacher)
                return Result<UserResponse>.Failure(Error.Validation("LinkedTeacherId is only valid for Teacher accounts."));
            if (await _uow.Repository<Teacher>().GetByIdAsync(request.LinkedTeacherId.Value, ct) is null)
                return Result<UserResponse>.Failure(Error.NotFound("Linked teacher"));
        }
        if (request.LinkedParentId is not null)
        {
            if (role != UserRole.Parent)
                return Result<UserResponse>.Failure(Error.Validation("LinkedParentId is only valid for Parent accounts."));
            if (await _uow.Repository<Parent>().GetByIdAsync(request.LinkedParentId.Value, ct) is null)
                return Result<UserResponse>.Failure(Error.NotFound("Linked parent"));
        }

        var user = new AppUser
        {
            FullName = request.FullName.Trim(),
            Email = request.Email.Trim().ToLowerInvariant(),
            PasswordHash = _passwordHasher.Hash(request.Password),
            Role = role,
            LinkedStudentId = request.LinkedStudentId,
            LinkedTeacherId = request.LinkedTeacherId,
            LinkedParentId = request.LinkedParentId
        };
        await _uow.Repository<AppUser>().AddAsync(user, ct);
        await _uow.SaveChangesAsync(ct);
        return Result<UserResponse>.Success(ToResponse(user));
    }

    public async Task<Result<List<UserResponse>>> GetUsersAsync(CancellationToken ct = default)
    {
        var users = await _uow.Repository<AppUser>().GetAllAsync(ct);
        return Result<List<UserResponse>>.Success(users.OrderBy(u => u.FullName).Select(ToResponse).ToList());
    }
}
