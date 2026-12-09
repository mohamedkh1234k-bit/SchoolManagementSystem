using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using School.Application.Common;
using School.Application.DTOs;
using School.Application.Interfaces;

namespace School.API.Controllers;

[Authorize]
public sealed class AcademicYearsController : ApiControllerBase
{
    private readonly IAcademicYearService _service;

    public AcademicYearsController(IAcademicYearService service) => _service = service;

    [HttpGet]
    public async Task<ActionResult<Result<List<AcademicYearResponse>>>> GetAll(CancellationToken ct)
        => Respond(await _service.GetAllAsync(ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Result<AcademicYearResponse>>> GetById(int id, CancellationToken ct)
        => Respond(await _service.GetByIdAsync(id, ct));

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<AcademicYearResponse>>> Create([FromBody] AcademicYearCreateDto dto, CancellationToken ct)
        => Respond(await _service.CreateAsync(dto, ct));

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<AcademicYearResponse>>> Update(int id, [FromBody] AcademicYearUpdateDto dto, CancellationToken ct)
        => Respond(await _service.UpdateAsync(id, dto, ct));

    [HttpPost("{id:int}/activate")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<AcademicYearResponse>>> Activate(int id, CancellationToken ct)
        => Respond(await _service.ActivateAsync(id, ct));

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result>> Delete(int id, CancellationToken ct)
        => Respond(await _service.DeleteAsync(id, ct));
}
