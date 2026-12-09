using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using School.Application.Common;
using School.Application.DTOs;
using School.Application.Interfaces;

namespace School.API.Controllers;

/// <summary>Admin configuration: the per-user Affairs permission flags.
/// Reading flags: Admins may read any Affairs user's flags; an Affairs user
/// may read only their own flags (the frontend needs them to render its menu).
/// Writing flags is Admin-only.</summary>
[Authorize]
public sealed class AdminController : ApiControllerBase
{
    private readonly IAuthService _authService;
    private readonly ICurrentUserService _currentUser;

    public AdminController(IAuthService authService, ICurrentUserService currentUser)
    {
        _authService = authService;
        _currentUser = currentUser;
    }

    /// <summary>GET /api/admin/affairs-permissions/{userId} — the 10 flags for one
    /// Affairs user (spec defaults when no row was stored yet).</summary>
    [HttpGet("affairs-permissions/{userId:int}")]
    public async Task<ActionResult<Result<AffairsPermissionsDto>>> GetAffairsPermissions(int userId, CancellationToken ct)
    {
        if (!_currentUser.IsAdmin && !(_currentUser.IsAffairs && _currentUser.UserId == userId))
            return Respond(Result<AffairsPermissionsDto>.Failure(Error.Forbidden("You can only view your own permissions.")));
        return Respond(await _authService.GetAffairsPermissionsAsync(userId, ct));
    }

    /// <summary>PUT /api/admin/affairs-permissions/{userId} — store the 10 flags
    /// for one Affairs user. Only Admins can grant or revoke Affairs permissions.</summary>
    [Authorize(Roles = "Admin")]
    [HttpPut("affairs-permissions/{userId:int}")]
    public async Task<ActionResult<Result<AffairsPermissionsDto>>> UpdateAffairsPermissions(
        int userId, [FromBody] AffairsPermissionsUpdateDto dto, CancellationToken ct)
        => Respond(await _authService.UpdateAffairsPermissionsAsync(userId, dto, ct));
}
