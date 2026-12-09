using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using School.Application.Common;
using School.Application.DTOs;
using School.Application.Interfaces;

namespace School.API.Controllers;

[Authorize]
public sealed class ClassesController : ApiControllerBase
{
    private readonly IClassService _service;
    public ClassesController(IClassService service) => _service = service;

    [HttpGet]
    public async Task<ActionResult<Result<List<ClassResponse>>>> GetAll([FromQuery] int? academicYearId, CancellationToken ct)
        => Respond(await _service.GetAllAsync(academicYearId, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Result<ClassResponse>>> GetById(int id, CancellationToken ct)
        => Respond(await _service.GetByIdAsync(id, ct));

    [HttpGet("{id:int}/students")]
    public async Task<ActionResult<Result<List<StudentResponse>>>> GetStudents(int id, CancellationToken ct)
        => Respond(await _service.GetStudentsAsync(id, ct));

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<ClassResponse>>> Create([FromBody] ClassCreateDto dto, CancellationToken ct)
        => Respond(await _service.CreateAsync(dto, ct));

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<ClassResponse>>> Update(int id, [FromBody] ClassCreateDto dto, CancellationToken ct)
        => Respond(await _service.UpdateAsync(id, dto, ct));

    [HttpPost("{id:int}/set-active")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<ClassResponse>>> SetActive(int id, [FromQuery] bool isActive, CancellationToken ct)
        => Respond(await _service.SetActiveAsync(id, isActive, ct));
}

[Authorize]
public sealed class EnrollmentsController : ApiControllerBase
{
    private readonly IEnrollmentService _service;
    public EnrollmentsController(IEnrollmentService service) => _service = service;

    [HttpGet]
    [Authorize(Roles = "Admin,Teacher,Affairs")]
    public async Task<ActionResult<Result<List<EnrollmentResponse>>>> GetAll(
        [FromQuery] int? classId, [FromQuery] int? studentId, CancellationToken ct)
        => Respond(await _service.GetAllAsync(classId, studentId, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Result<EnrollmentResponse>>> GetById(int id, CancellationToken ct)
        => Respond(await _service.GetByIdAsync(id, ct));

    [HttpPost]
    [Authorize(Roles = "Admin,Affairs")]
    public async Task<ActionResult<Result<EnrollmentResponse>>> Enroll([FromBody] EnrollmentCreateDto dto, CancellationToken ct)
        => Respond(await _service.EnrollAsync(dto, ct));

    [HttpPost("{id:int}/transfer")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<EnrollmentResponse>>> Transfer(int id, [FromBody] TransferDto dto, CancellationToken ct)
        => Respond(await _service.TransferAsync(id, dto, ct));

    [HttpPost("{id:int}/withdraw")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<EnrollmentResponse>>> Withdraw(int id, CancellationToken ct)
        => Respond(await _service.WithdrawAsync(id, ct));
}

[Authorize]
public sealed class AssignmentsController : ApiControllerBase
{
    private readonly IAssignmentService _service;
    public AssignmentsController(IAssignmentService service) => _service = service;

    [HttpGet]
    public async Task<ActionResult<Result<List<AssignmentResponse>>>> GetAll(
        [FromQuery] int? teacherId, [FromQuery] int? classId, CancellationToken ct)
        => Respond(await _service.GetAllAsync(teacherId, classId, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Result<AssignmentResponse>>> GetById(int id, CancellationToken ct)
        => Respond(await _service.GetByIdAsync(id, ct));

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<AssignmentResponse>>> Create([FromBody] AssignmentCreateDto dto, CancellationToken ct)
        => Respond(await _service.CreateAsync(dto, ct));

    [HttpPost("{id:int}/end")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<AssignmentResponse>>> End(int id, CancellationToken ct)
        => Respond(await _service.EndAsync(id, ct));
}
