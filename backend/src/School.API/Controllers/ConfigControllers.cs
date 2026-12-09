using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using School.Application.Common;
using School.Application.DTOs;
using School.Application.Interfaces;

namespace School.API.Controllers;

[Authorize]
public sealed class StagesController : ApiControllerBase
{
    private readonly IStageService _service;
    public StagesController(IStageService service) => _service = service;

    [HttpGet]
    public async Task<ActionResult<Result<List<StageResponse>>>> GetAll(CancellationToken ct)
        => Respond(await _service.GetAllAsync(ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Result<StageResponse>>> GetById(int id, CancellationToken ct)
        => Respond(await _service.GetByIdAsync(id, ct));

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<StageResponse>>> Create([FromBody] StageCreateDto dto, CancellationToken ct)
        => Respond(await _service.CreateAsync(dto, ct));

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<StageResponse>>> Update(int id, [FromBody] StageCreateDto dto, CancellationToken ct)
        => Respond(await _service.UpdateAsync(id, dto, ct));

    [HttpPost("{id:int}/set-active")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<StageResponse>>> SetActive(int id, [FromQuery] bool isActive, CancellationToken ct)
        => Respond(await _service.SetActiveAsync(id, isActive, ct));
}

[Authorize]
public sealed class GradeLevelsController : ApiControllerBase
{
    private readonly IGradeLevelService _service;
    public GradeLevelsController(IGradeLevelService service) => _service = service;

    [HttpGet]
    public async Task<ActionResult<Result<List<GradeLevelResponse>>>> GetAll([FromQuery] int? stageId, CancellationToken ct)
        => Respond(await _service.GetAllAsync(stageId, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Result<GradeLevelResponse>>> GetById(int id, CancellationToken ct)
        => Respond(await _service.GetByIdAsync(id, ct));

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<GradeLevelResponse>>> Create([FromBody] GradeLevelCreateDto dto, CancellationToken ct)
        => Respond(await _service.CreateAsync(dto, ct));

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<GradeLevelResponse>>> Update(int id, [FromBody] GradeLevelCreateDto dto, CancellationToken ct)
        => Respond(await _service.UpdateAsync(id, dto, ct));

    [HttpPost("{id:int}/set-active")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<GradeLevelResponse>>> SetActive(int id, [FromQuery] bool isActive, CancellationToken ct)
        => Respond(await _service.SetActiveAsync(id, isActive, ct));
}

[Authorize]
public sealed class SubjectsController : ApiControllerBase
{
    private readonly ISubjectService _service;
    public SubjectsController(ISubjectService service) => _service = service;

    [HttpGet]
    public async Task<ActionResult<Result<List<SubjectResponse>>>> GetAll(CancellationToken ct)
        => Respond(await _service.GetAllAsync(ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Result<SubjectResponse>>> GetById(int id, CancellationToken ct)
        => Respond(await _service.GetByIdAsync(id, ct));

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<SubjectResponse>>> Create([FromBody] SubjectCreateDto dto, CancellationToken ct)
        => Respond(await _service.CreateAsync(dto, ct));

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<SubjectResponse>>> Update(int id, [FromBody] SubjectCreateDto dto, CancellationToken ct)
        => Respond(await _service.UpdateAsync(id, dto, ct));

    [HttpPost("{id:int}/set-active")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<SubjectResponse>>> SetActive(int id, [FromQuery] bool isActive, CancellationToken ct)
        => Respond(await _service.SetActiveAsync(id, isActive, ct));
}

[Authorize]
public sealed class GradeSubjectsController : ApiControllerBase
{
    private readonly IGradeSubjectService _service;
    public GradeSubjectsController(IGradeSubjectService service) => _service = service;

    [HttpGet]
    public async Task<ActionResult<Result<List<GradeSubjectResponse>>>> GetAll(
        [FromQuery] int? gradeLevelId, [FromQuery] int? academicYearId, CancellationToken ct)
        => Respond(await _service.GetAllAsync(gradeLevelId, academicYearId, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Result<GradeSubjectResponse>>> GetById(int id, CancellationToken ct)
        => Respond(await _service.GetByIdAsync(id, ct));

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<GradeSubjectResponse>>> Create([FromBody] GradeSubjectCreateDto dto, CancellationToken ct)
        => Respond(await _service.CreateAsync(dto, ct));

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result>> Delete(int id, CancellationToken ct)
        => Respond(await _service.DeleteAsync(id, ct));
}
