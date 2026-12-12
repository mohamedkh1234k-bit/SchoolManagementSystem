using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using School.Application.Common;
using School.Application.DTOs;
using School.Application.Interfaces;

namespace School.API.Controllers;

/// <summary>School fees. Admin/Accountant manage; Parent reads children's
/// fees and Student reads their own (enforced in the service).</summary>
[Authorize]
public sealed class FeesController : ApiControllerBase
{
    private readonly IFeeService _service;
    public FeesController(IFeeService service) => _service = service;

    /// <summary>GET /api/fees?studentId=&amp;academicYearId= — role-scoped list.</summary>
    [HttpGet]
    [Authorize(Roles = "Admin,Accountant,Parent,Student")]
    public async Task<ActionResult<Result<List<FeeResponse>>>> GetAll(
        [FromQuery] int? studentId, [FromQuery] int? academicYearId, CancellationToken ct)
        => Respond(await _service.GetAllAsync(studentId, academicYearId, ct));

    [HttpGet("{id:int}")]
    [Authorize(Roles = "Admin,Accountant,Parent,Student")]
    public async Task<ActionResult<Result<FeeResponse>>> GetById(int id, CancellationToken ct)
        => Respond(await _service.GetByIdAsync(id, ct));

    [HttpPost]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<Result<FeeResponse>>> Create([FromBody] FeeCreateDto dto, CancellationToken ct)
        => Respond(await _service.CreateAsync(dto, ct));

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<Result<FeeResponse>>> Update(int id, [FromBody] FeeUpdateDto dto, CancellationToken ct)
        => Respond(await _service.UpdateAsync(id, dto, ct));

    /// <summary>DELETE /api/fees/{id} — a fee with payments is deactivated
    /// (history kept); a fee without payments is removed.</summary>
    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<Result>> Delete(int id, CancellationToken ct)
        => Respond(await _service.DeleteAsync(id, ct));
}

/// <summary>Payments recorded against fees. Admin/Accountant record them;
/// Parent/Student can read payments for their own fees.</summary>
[Authorize]
public sealed class PaymentsController : ApiControllerBase
{
    private readonly IPaymentService _service;
    public PaymentsController(IPaymentService service) => _service = service;

    /// <summary>GET /api/payments?feeId=&amp;studentId= — role-scoped list.</summary>
    [HttpGet]
    [Authorize(Roles = "Admin,Accountant,Parent,Student")]
    public async Task<ActionResult<Result<List<PaymentResponse>>>> GetAll(
        [FromQuery] int? feeId, [FromQuery] int? studentId, CancellationToken ct)
        => Respond(await _service.GetAllAsync(feeId, studentId, ct));

    [HttpPost]
    [Authorize(Roles = "Admin,Accountant")]
    public async Task<ActionResult<Result<PaymentResponse>>> Create([FromBody] PaymentCreateDto dto, CancellationToken ct)
        => Respond(await _service.CreateAsync(dto, ct));
}

/// <summary>Notifications (absence alerts and more). Parent sees their own,
/// Student sees notifications about themselves, Admin sees all.</summary>
[Authorize]
public sealed class NotificationsController : ApiControllerBase
{
    private readonly INotificationService _service;
    public NotificationsController(INotificationService service) => _service = service;

    /// <summary>GET /api/notifications?unreadOnly=true — role-scoped list.</summary>
    [HttpGet]
    [Authorize(Roles = "Admin,Parent,Student")]
    public async Task<ActionResult<Result<List<NotificationResponse>>>> GetAll(
        [FromQuery] bool unreadOnly, CancellationToken ct)
        => Respond(await _service.GetAllAsync(unreadOnly, ct));

    [HttpPut("{id:int}/read")]
    [Authorize(Roles = "Admin,Parent,Student")]
    public async Task<ActionResult<Result<NotificationResponse>>> MarkRead(int id, CancellationToken ct)
        => Respond(await _service.MarkReadAsync(id, ct));

    [HttpPost("read-all")]
    [Authorize(Roles = "Admin,Parent,Student")]
    public async Task<ActionResult<Result>> MarkAllRead(CancellationToken ct)
        => Respond(await _service.MarkAllReadAsync(ct));
}
