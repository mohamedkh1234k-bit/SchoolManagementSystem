using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using School.Application.Common;
using School.Application.DTOs;
using School.Application.Interfaces;

namespace School.API.Controllers;

/// <summary>Aggregate reports for the Reports page. Admin/Accountant see
/// school totals; Teacher sees only assigned classes / subjects. Fee reports
/// are Admin/Accountant only, and calculated results follow student ownership.</summary>
[Authorize]
public sealed class ReportsController : ApiControllerBase
{
    private readonly IReportService _service;
    public ReportsController(IReportService service) => _service = service;

    /// <summary>GET /api/reports/attendance — attendance totals per class.</summary>
    [HttpGet("attendance")]
    [Authorize(Roles = "Admin,Teacher,Accountant")]
    public async Task<ActionResult<Result<List<AttendanceReportRowDto>>>> Attendance(CancellationToken ct)
        => Respond(await _service.GetAttendanceReportAsync(ct));

    /// <summary>GET /api/reports/grades — grade totals per subject.</summary>
    [HttpGet("grades")]
    [Authorize(Roles = "Admin,Teacher,Accountant")]
    public async Task<ActionResult<Result<List<GradesReportRowDto>>>> Grades(CancellationToken ct)
        => Respond(await _service.GetGradesReportAsync(ct));

    /// <summary>GET /api/reports/students — active totals per class/stage.</summary>
    [HttpGet("students")]
    [Authorize(Roles = "Admin,Teacher,Affairs,Accountant")]
    public async Task<ActionResult<Result<StudentsReportDto>>> Students(CancellationToken ct)
        => Respond(await _service.GetStudentsReportAsync(ct));

    /// <summary>GET /api/reports/fees — due/collected/outstanding + overdue list.</summary>
    [HttpGet("fees")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<Result<FeesReportDto>>> Fees(CancellationToken ct)
        => Respond(await _service.GetFeesReportAsync(ct));

    /// <summary>GET /api/reports/results?studentId= — per-subject average
    /// percentage, overall percentage and letter grade for one student.</summary>
    [HttpGet("results")]
    [Authorize(Roles = "Admin,Teacher,Parent,Student")]
    public async Task<ActionResult<Result<StudentResultsDto>>> Results(
        [FromQuery] int studentId, CancellationToken ct)
        => Respond(await _service.GetResultsAsync(studentId, ct));
}
