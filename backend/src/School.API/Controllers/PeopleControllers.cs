using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using School.Application.Common;
using School.Application.DTOs;
using School.Application.Interfaces;

namespace School.API.Controllers;

[Authorize]
public sealed class StudentsController : ApiControllerBase
{
    private readonly IStudentService _service;
    public StudentsController(IStudentService service) => _service = service;

    [HttpGet]
    [Authorize(Roles = "Admin,Teacher,Affairs")]
    public async Task<ActionResult<Result<PagedResult<StudentResponse>>>> GetPaged(
        [FromQuery] int page = 1, [FromQuery] int pageSize = 20, CancellationToken ct = default)
        => Respond(await _service.GetPagedAsync(page, pageSize, ct));

    [HttpGet("all")]
    [Authorize(Roles = "Admin,Teacher,Affairs")]
    public async Task<ActionResult<Result<List<StudentResponse>>>> GetAll(CancellationToken ct)
        => Respond(await _service.GetAllAsync(ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Result<StudentResponse>>> GetById(int id, CancellationToken ct)
        => Respond(await _service.GetByIdAsync(id, ct));

    [HttpPost]
    [Authorize(Roles = "Admin,Affairs")]
    public async Task<ActionResult<Result<StudentResponse>>> Create([FromBody] StudentCreateDto dto, CancellationToken ct)
        => Respond(await _service.CreateAsync(dto, ct));

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin,Affairs")]
    public async Task<ActionResult<Result<StudentResponse>>> Update(int id, [FromBody] StudentUpdateDto dto, CancellationToken ct)
        => Respond(await _service.UpdateAsync(id, dto, ct));

    [HttpPost("{id:int}/set-active")]
    [Authorize(Roles = "Admin,Affairs")]
    public async Task<ActionResult<Result<StudentResponse>>> SetActive(int id, [FromQuery] bool isActive, CancellationToken ct)
        => Respond(await _service.SetActiveAsync(id, isActive, ct));
}

[Authorize]
public sealed class ParentsController : ApiControllerBase
{
    private readonly IParentService _service;
    public ParentsController(IParentService service) => _service = service;

    [HttpGet]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<List<ParentResponse>>>> GetAll(CancellationToken ct)
        => Respond(await _service.GetAllAsync(ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Result<ParentResponse>>> GetById(int id, CancellationToken ct)
        => Respond(await _service.GetByIdAsync(id, ct));

    [HttpGet("{id:int}/children")]
    public async Task<ActionResult<Result<List<StudentResponse>>>> GetChildren(int id, CancellationToken ct)
        => Respond(await _service.GetChildrenAsync(id, ct));

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<ParentResponse>>> Create([FromBody] ParentCreateDto dto, CancellationToken ct)
        => Respond(await _service.CreateAsync(dto, ct));

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<ParentResponse>>> Update(int id, [FromBody] ParentCreateDto dto, CancellationToken ct)
        => Respond(await _service.UpdateAsync(id, dto, ct));

    [HttpPost("link")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result>> LinkToStudent([FromBody] LinkParentDto dto, CancellationToken ct)
        => Respond(await _service.LinkToStudentAsync(dto, ct));

    [HttpDelete("unlink")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result>> UnlinkFromStudent([FromQuery] int studentId, [FromQuery] int parentId, CancellationToken ct)
        => Respond(await _service.UnlinkFromStudentAsync(studentId, parentId, ct));
}

[Authorize]
public sealed class TeachersController : ApiControllerBase
{
    private readonly ITeacherService _service;
    public TeachersController(ITeacherService service) => _service = service;

    [HttpGet]
    public async Task<ActionResult<Result<List<TeacherResponse>>>> GetAll(CancellationToken ct)
        => Respond(await _service.GetAllAsync(ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Result<TeacherResponse>>> GetById(int id, CancellationToken ct)
        => Respond(await _service.GetByIdAsync(id, ct));

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<TeacherResponse>>> Create([FromBody] TeacherCreateDto dto, CancellationToken ct)
        => Respond(await _service.CreateAsync(dto, ct));

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<TeacherResponse>>> Update(int id, [FromBody] TeacherUpdateDto dto, CancellationToken ct)
        => Respond(await _service.UpdateAsync(id, dto, ct));

    [HttpPost("{id:int}/deactivate")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<TeacherResponse>>> Deactivate(int id, CancellationToken ct)
        => Respond(await _service.DeactivateAsync(id, ct));
}
