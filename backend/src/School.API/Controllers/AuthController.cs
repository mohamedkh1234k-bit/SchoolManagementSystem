using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using School.Application.Common;
using School.Application.DTOs;
using School.Application.Interfaces;

namespace School.API.Controllers;

public sealed class AuthController : ApiControllerBase
{
    private readonly IAuthService _authService;

    public AuthController(IAuthService authService) => _authService = authService;

    /// <summary>POST /api/auth/login — returns a JWT token + role + linked ids.</summary>
    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<ActionResult<Result<LoginResponse>>> Login([FromBody] LoginRequest request, CancellationToken ct)
        => Respond(await _authService.LoginAsync(request, ct));

    /// <summary>POST /api/auth/register — create an account + its linked profile in one call.
    /// Admin can create any role. Affairs can only create Student/Teacher/Parent accounts
    /// and only when the matching CanCreate* permission flag is granted; creating an
    /// Admin or Affairs account is Admin-only. There is NO public sign-up: this endpoint
    /// requires authentication and an Admin or Affairs role, so students, parents and
    /// teachers only ever log in — accounts are created for them by staff.</summary>
    [HttpPost("register")]
    [Authorize(Roles = "Admin,Affairs")]
    public async Task<ActionResult<Result<RegisterResponse>>> Register([FromBody] RegisterRequest request, CancellationToken ct)
    {
        var result = await _authService.RegisterAsync(request, ct);
        if (result.IsSuccess) return StatusCode(StatusCodes.Status201Created, result);
        return Respond(result);
    }

    /// <summary>GET /api/auth/users — Admin sees all accounts; Affairs sees the same list.</summary>
    [HttpGet("users")]
    [Authorize(Roles = "Admin,Affairs")]
    public async Task<ActionResult<Result<List<UserResponse>>>> GetUsers(CancellationToken ct)
        => Respond(await _authService.GetUsersAsync(ct));

    /// <summary>POST /api/auth/users/{id}/activate — Admin, or Affairs with CanActivateDeactivate.</summary>
    [HttpPost("users/{id:int}/activate")]
    [Authorize(Roles = "Admin,Affairs")]
    public async Task<ActionResult<Result<UserResponse>>> Activate(int id, CancellationToken ct)
        => Respond(await _authService.SetUserActiveAsync(id, true, ct));

    /// <summary>POST /api/auth/users/{id}/deactivate — Admin, or Affairs with CanActivateDeactivate.</summary>
    [HttpPost("users/{id:int}/deactivate")]
    [Authorize(Roles = "Admin,Affairs")]
    public async Task<ActionResult<Result<UserResponse>>> Deactivate(int id, CancellationToken ct)
        => Respond(await _authService.SetUserActiveAsync(id, false, ct));

    /// <summary>POST /api/auth/users/{id}/reset-password — Admin, or Affairs with
    /// CanResetPassword. Returns a temporary password exactly once.</summary>
    [HttpPost("users/{id:int}/reset-password")]
    [Authorize(Roles = "Admin,Affairs")]
    public async Task<ActionResult<Result<ResetPasswordResponse>>> ResetPassword(int id, CancellationToken ct)
        => Respond(await _authService.ResetUserPasswordAsync(id, ct));

    /// <summary>DELETE /api/auth/users/{id} — Admin, or Affairs with CanDeleteAccounts.
    /// Only the login account is deleted; the linked person record and its history are kept.</summary>
    [HttpDelete("users/{id:int}")]
    [Authorize(Roles = "Admin,Affairs")]
    public async Task<ActionResult<Result>> DeleteUser(int id, CancellationToken ct)
        => Respond(await _authService.DeleteUserAsync(id, ct));

    /// <summary>POST /api/auth/change-password — any signed-in user, own account only.</summary>
    [HttpPost("change-password")]
    [Authorize]
    public async Task<ActionResult<Result>> ChangePassword([FromBody] ChangePasswordRequest request, CancellationToken ct)
        => Respond(await _authService.ChangePasswordAsync(request, ct));

    /// <summary>POST /api/auth/forgot-password — anonymous. Always returns success so
    /// nobody can probe whether an email has an account.</summary>
    [HttpPost("forgot-password")]
    [AllowAnonymous]
    public async Task<ActionResult<Result>> ForgotPassword([FromBody] ForgotPasswordRequest request, CancellationToken ct)
        => Respond(await _authService.ForgotPasswordAsync(request, ct));

    /// <summary>POST /api/auth/reset-password — anonymous, with a valid 1-hour token.</summary>
    [HttpPost("reset-password")]
    [AllowAnonymous]
    public async Task<ActionResult<Result>> ResetPassword([FromBody] ResetPasswordRequest request, CancellationToken ct)
        => Respond(await _authService.ResetPasswordAsync(request, ct));
}
