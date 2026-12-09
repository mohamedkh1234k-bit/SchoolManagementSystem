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

    /// <summary>POST /api/auth/register-admin-only — only an Admin can create accounts.
    /// There is no public sign-up: student-affairs staff (الشئون) create every
    /// account through this endpoint or the Students / Teachers / Parents pages;
    /// students, parents and teachers only ever log in.</summary>
    [HttpPost("register-admin-only")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<UserResponse>>> Register([FromBody] RegisterRequest request, CancellationToken ct)
        => Respond(await _authService.RegisterAsync(request, ct));

    [HttpGet("users")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<List<UserResponse>>>> GetUsers(CancellationToken ct)
        => Respond(await _authService.GetUsersAsync(ct));
}
