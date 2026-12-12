using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using School.Application.Common;
using School.Application.DTOs;
using School.Application.Interfaces;

namespace School.API.Controllers;

[Authorize]
public sealed class AttendanceController : ApiControllerBase
{
    private readonly IAttendanceService _service;
    public AttendanceController(IAttendanceService service) => _service = service;

    /// <summary>GET /api/attendance — plain list, optional ?date= filter.
    /// Role-scoped in the service (Admin/Affairs all; Teacher assigned classes;
    /// Student own; Parent children).</summary>
    [HttpGet]
    public async Task<ActionResult<Result<List<AttendanceResponse>>>> GetAll([FromQuery] DateTime? date, CancellationToken ct)
        => Respond(await _service.GetAllAsync(date, ct));

    [HttpGet("class/{classId:int}")]
    public async Task<ActionResult<Result<List<AttendanceResponse>>>> GetByClass(
        int classId, [FromQuery] DateTime date, CancellationToken ct)
        => Respond(await _service.GetByClassAsync(classId, date, ct));

    [HttpGet("student/{studentId:int}")]
    public async Task<ActionResult<Result<List<AttendanceResponse>>>> GetByStudent(int studentId, CancellationToken ct)
        => Respond(await _service.GetByStudentAsync(studentId, ct));

    [HttpPost]
    [Authorize(Roles = "Admin,Teacher")]
    public async Task<ActionResult<Result<AttendanceResponse>>> Record([FromBody] AttendanceCreateDto dto, CancellationToken ct)
        => Respond(await _service.RecordAsync(dto, ct));

    [HttpPost("bulk")]
    [Authorize(Roles = "Admin,Teacher")]
    public async Task<ActionResult<Result<List<AttendanceResponse>>>> RecordBulk([FromBody] BulkAttendanceDto dto, CancellationToken ct)
        => Respond(await _service.RecordBulkAsync(dto, ct));
}

[Authorize]
public sealed class AssessmentsController : ApiControllerBase
{
    private readonly IAssessmentService _service;
    public AssessmentsController(IAssessmentService service) => _service = service;

    [HttpGet]
    public async Task<ActionResult<Result<List<AssessmentResponse>>>> GetAll([FromQuery] int? classId, CancellationToken ct)
        => Respond(await _service.GetAllAsync(classId, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Result<AssessmentResponse>>> GetById(int id, CancellationToken ct)
        => Respond(await _service.GetByIdAsync(id, ct));

    [HttpPost]
    [Authorize(Roles = "Admin,Teacher")]
    public async Task<ActionResult<Result<AssessmentResponse>>> Create([FromBody] AssessmentCreateDto dto, CancellationToken ct)
        => Respond(await _service.CreateAsync(dto, ct));

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result>> Delete(int id, CancellationToken ct)
        => Respond(await _service.DeleteAsync(id, ct));
}

[Authorize]
public sealed class GradesController : ApiControllerBase
{
    private readonly IGradeService _service;
    public GradesController(IGradeService service) => _service = service;

    /// <summary>GET /api/grades — plain list, role-scoped in the service.</summary>
    [HttpGet]
    public async Task<ActionResult<Result<List<GradeResponse>>>> GetAll(CancellationToken ct)
        => Respond(await _service.GetAllAsync(ct));

    [HttpGet("assessment/{assessmentId:int}")]
    public async Task<ActionResult<Result<List<GradeResponse>>>> GetByAssessment(int assessmentId, CancellationToken ct)
        => Respond(await _service.GetByAssessmentAsync(assessmentId, ct));

    [HttpGet("student/{studentId:int}")]
    public async Task<ActionResult<Result<List<GradeResponse>>>> GetByStudent(int studentId, CancellationToken ct)
        => Respond(await _service.GetByStudentAsync(studentId, ct));

    [HttpPost]
    [Authorize(Roles = "Admin,Teacher,Affairs")]
    public async Task<ActionResult<Result<GradeResponse>>> Record([FromBody] GradeCreateDto dto, CancellationToken ct)
        => Respond(await _service.RecordAsync(dto, ct));

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin,Teacher,Affairs")]
    public async Task<ActionResult<Result<GradeResponse>>> Update(int id, [FromBody] UpdateGradeDto dto, CancellationToken ct)
        => Respond(await _service.UpdateAsync(id, dto.Score, dto.Notes, ct));
}

[Authorize]
public sealed class TimetableController : ApiControllerBase
{
    private readonly ITimetableService _service;
    public TimetableController(ITimetableService service) => _service = service;

    /// <summary>GET /api/timetable — plain list, role-scoped in the service.</summary>
    [HttpGet]
    public async Task<ActionResult<Result<List<TimetableResponse>>>> GetAll(CancellationToken ct)
        => Respond(await _service.GetAllAsync(ct));

    [HttpGet("class/{classId:int}")]
    public async Task<ActionResult<Result<List<TimetableResponse>>>> GetByClass(int classId, CancellationToken ct)
        => Respond(await _service.GetByClassAsync(classId, ct));

    [HttpGet("teacher/{teacherId:int}")]
    public async Task<ActionResult<Result<List<TimetableResponse>>>> GetByTeacher(int teacherId, CancellationToken ct)
        => Respond(await _service.GetByTeacherAsync(teacherId, ct));

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<TimetableResponse>>> Create([FromBody] TimetableCreateDto dto, CancellationToken ct)
        => Respond(await _service.CreateAsync(dto, ct));

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result>> Delete(int id, CancellationToken ct)
        => Respond(await _service.DeleteAsync(id, ct));
}

[Authorize]
public sealed class AnnouncementsController : ApiControllerBase
{
    private readonly IAnnouncementService _service;
    public AnnouncementsController(IAnnouncementService service) => _service = service;

    [HttpGet]
    public async Task<ActionResult<Result<List<AnnouncementResponse>>>> GetAll([FromQuery] string? audience, CancellationToken ct)
        => Respond(await _service.GetAllAsync(audience, ct));

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<AnnouncementResponse>>> Create([FromBody] AnnouncementCreateDto dto, CancellationToken ct)
        => Respond(await _service.CreateAsync(dto, ct));

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result>> Delete(int id, CancellationToken ct)
        => Respond(await _service.DeleteAsync(id, ct));
}

[Authorize]
public sealed class DashboardsController : ApiControllerBase
{
    private readonly IDashboardService _service;
    public DashboardsController(IDashboardService service) => _service = service;

    [HttpGet("admin")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<Result<AdminDashboardDto>>> Admin(CancellationToken ct)
        => Respond(await _service.GetAdminDashboardAsync(ct));

    [HttpGet("teacher")]
    [Authorize(Roles = "Teacher")]
    public async Task<ActionResult<Result<TeacherDashboardDto>>> Teacher(CancellationToken ct)
        => Respond(await _service.GetTeacherDashboardAsync(ct));

    [HttpGet("student")]
    [Authorize(Roles = "Student")]
    public async Task<ActionResult<Result<StudentDashboardDto>>> Student(CancellationToken ct)
        => Respond(await _service.GetStudentDashboardAsync(ct));

    [HttpGet("parent")]
    [Authorize(Roles = "Parent")]
    public async Task<ActionResult<Result<ParentDashboardDto>>> Parent(CancellationToken ct)
        => Respond(await _service.GetParentDashboardAsync(ct));

    [HttpGet("affairs")]
    [Authorize(Roles = "Affairs")]
    public async Task<ActionResult<Result<AffairsDashboardDto>>> Affairs(CancellationToken ct)
        => Respond(await _service.GetAffairsDashboardAsync(ct));

    [HttpGet("accountant")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<Result<AccountantDashboardDto>>> Accountant(CancellationToken ct)
        => Respond(await _service.GetAccountantDashboardAsync(ct));
}
