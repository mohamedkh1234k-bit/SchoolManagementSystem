using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using School.Application.Common;
using School.Application.DTOs;
using School.Application.Interfaces;

namespace School.API.Controllers;

/// <summary>Aggregate reports for the Reports page. Admin sees everything;
/// Teacher sees only their assigned classes / subjects.</summary>
[Authorize]
public sealed class ReportsController : ApiControllerBase
{
    private readonly IReportService _service;
    public ReportsController(IReportService service) => _service = service;

    /// <summary>GET /api/reports/attendance — attendance totals per class.</summary>
    [HttpGet("attendance")]
    [Authorize(Roles = "Admin,Teacher")]
    public async Task<ActionResult<Result<List<AttendanceReportRowDto>>>> Attendance(CancellationToken ct)
        => Respond(await _service.GetAttendanceReportAsync(ct));

    /// <summary>GET /api/reports/grades — grade totals per subject.</summary>
    [HttpGet("grades")]
    [Authorize(Roles = "Admin,Teacher")]
    public async Task<ActionResult<Result<List<GradesReportRowDto>>>> Grades(CancellationToken ct)
        => Respond(await _service.GetGradesReportAsync(ct));
}
