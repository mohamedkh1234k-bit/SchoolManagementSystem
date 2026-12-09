using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using School.Application.Common;
using School.Application.DTOs;
using School.Application.Interfaces;

namespace School.API.Controllers;

/// <summary>Student ↔ parent links. The frontend's generic list/create helpers
/// call this resource as "student-parents".</summary>
[Authorize]
public sealed class StudentParentsController : ApiControllerBase
{
    private readonly IParentService _service;
    public StudentParentsController(IParentService service) => _service = service;

    /// <summary>GET /api/student-parents — Admin/Affairs see all links;
    /// Teacher sees links for students in assigned classes; Student sees own
    /// links; Parent sees own links.</summary>
    [HttpGet]
    public async Task<ActionResult<Result<List<StudentParentResponse>>>> GetAll(CancellationToken ct)
        => Respond(await _service.GetLinksAsync(ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Result<StudentParentResponse>>> GetById(int id, CancellationToken ct)
        => Respond(await _service.GetLinkByIdAsync(id, ct));

    /// <summary>POST /api/student-parents — link a parent to a student (Admin/Affairs).</summary>
    [HttpPost]
    [Authorize(Roles = "Admin,Affairs")]
    public async Task<ActionResult<Result<StudentParentResponse>>> Create([FromBody] LinkParentDto dto, CancellationToken ct)
        => Respond(await _service.CreateLinkAsync(dto, ct));

    /// <summary>DELETE /api/student-parents/{id} — remove one link (Admin only).</summary>
    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result>> Delete(int id, CancellationToken ct)
        => Respond(await _service.DeleteLinkAsync(id, ct));
}
