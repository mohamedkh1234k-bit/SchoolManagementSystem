using School.Application.Common;
using School.Application.DTOs;
using School.Application.Interfaces;
using School.Domain;
using School.Domain.Entities;

namespace School.Application.Services;

/// <summary>
/// School fees and payments. Admin and Accountant manage them; a Parent can
/// read only their children's fees and a Student only their own. Teachers and
/// Student Affairs have no access to finance data.
/// </summary>
internal static class FinanceRules
{
    public static bool IsManager(ICurrentUserService user) => user.IsAdmin || user.IsAccountant;

    public static Result RequireManager(ICurrentUserService user)
        => IsManager(user)
            ? Result.Success()
            : Result.Failure(Error.Forbidden("Only an Admin or Accountant can manage fees and payments."));

    /// <summary>May the current user read finance data for this student?</summary>
    public static async Task<Result> CanReadStudentFinanceAsync(
        IUnitOfWork uow, ICurrentUserService user, int studentId, CancellationToken ct)
    {
        if (IsManager(user)) return Result.Success();
        if (user.IsStudent)
            return user.LinkedStudentId == studentId
                ? Result.Success()
                : Result.Failure(Error.Forbidden("Students can only view their own fees."));
        if (user.IsParent)
        {
            if (user.LinkedParentId is null)
                return Result.Failure(Error.Forbidden("No parent profile is linked to this account."));
            return await Ownership.IsLinkedChildAsync(uow, user.LinkedParentId.Value, studentId, ct)
                ? Result.Success()
                : Result.Failure(Error.Forbidden("Parents can only view their own children's fees."));
        }
        return Result.Failure(Error.Forbidden("Teachers and Student Affairs cannot access fees or payments."));
    }

    /// <summary>Student ids whose finance data the current user may list.
    /// Null means "all" (Admin / Accountant); Parent -> children; Student -> self;
    /// Teacher / Affairs -> none.</summary>
    public static async Task<HashSet<int>?> VisibleFinanceStudentIdsAsync(
        IUnitOfWork uow, ICurrentUserService user, CancellationToken ct)
    {
        if (IsManager(user)) return null;
        if (user.IsStudent)
            return user.LinkedStudentId is null ? new HashSet<int>() : new HashSet<int> { user.LinkedStudentId.Value };
        if (user.IsParent)
        {
            if (user.LinkedParentId is null) return new HashSet<int>();
            var links = await uow.Repository<StudentParent>()
                .FindAsync(sp => sp.ParentId == user.LinkedParentId.Value, ct);
            return links.Select(l => l.StudentId).ToHashSet();
        }
        return new HashSet<int>();
    }

    public static FeeStatus StatusFor(Fee fee, decimal paidAmount, DateTime today)
    {
        var remaining = fee.Amount - paidAmount;
        if (remaining <= 0) return FeeStatus.Paid;
        if (fee.DueDate.Date < today) return FeeStatus.Overdue;
        return paidAmount > 0 ? FeeStatus.Partial : FeeStatus.Unpaid;
    }
}

public sealed class FeeService : IFeeService
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public FeeService(IUnitOfWork uow, ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    internal static async Task<FeeResponse> ToResponseAsync(IUnitOfWork uow, Fee fee, CancellationToken ct)
    {
        var student = await uow.Repository<Student>().GetByIdAsync(fee.StudentId, ct);
        var year = await uow.Repository<AcademicYear>().GetByIdAsync(fee.AcademicYearId, ct);
        var payments = await uow.Repository<Payment>().FindAsync(p => p.FeeId == fee.Id, ct);
        var paid = payments.Sum(p => p.Amount);
        var paymentResponses = new List<PaymentResponse>();
        foreach (var payment in payments.OrderBy(p => p.PaymentDate).ThenBy(p => p.Id))
            paymentResponses.Add(await PaymentService.ToResponseAsync(uow, payment, ct));
        return new FeeResponse
        {
            Id = fee.Id,
            StudentId = fee.StudentId,
            StudentName = student?.FullName ?? string.Empty,
            AcademicYearId = fee.AcademicYearId,
            AcademicYearName = year?.Name ?? string.Empty,
            Title = fee.Title,
            Amount = fee.Amount,
            PaidAmount = paid,
            Remaining = Math.Max(0, fee.Amount - paid),
            Status = FinanceRules.StatusFor(fee, paid, DateTime.UtcNow.Date).ToString(),
            DueDate = fee.DueDate,
            Notes = fee.Notes,
            IsActive = fee.IsActive,
            Payments = paymentResponses,
            CreatedAt = fee.CreatedAt
        };
    }

    public async Task<Result<List<FeeResponse>>> GetAllAsync(
        int? studentId = null, int? academicYearId = null, CancellationToken ct = default)
    {
        if (studentId is not null)
        {
            var allowed = await FinanceRules.CanReadStudentFinanceAsync(_uow, _currentUser, studentId.Value, ct);
            if (!allowed.IsSuccess) return Result<List<FeeResponse>>.Failure(allowed.Error!);
        }
        var visibleStudentIds = await FinanceRules.VisibleFinanceStudentIdsAsync(_uow, _currentUser, ct);
        if (visibleStudentIds is not null && visibleStudentIds.Count == 0 && !_currentUser.IsParent && !_currentUser.IsStudent)
            return Result<List<FeeResponse>>.Failure(
                Error.Forbidden("Teachers and Student Affairs cannot access fees or payments."));

        var all = await _uow.Repository<Fee>().GetAllAsync(ct);
        var result = new List<FeeResponse>();
        foreach (var fee in all
                     .Where(f => visibleStudentIds is null || visibleStudentIds.Contains(f.StudentId))
                     .Where(f => studentId is null || f.StudentId == studentId.Value)
                     .Where(f => academicYearId is null || f.AcademicYearId == academicYearId.Value)
                     .OrderBy(f => f.DueDate).ThenBy(f => f.Id))
            result.Add(await ToResponseAsync(_uow, fee, ct));
        return Result<List<FeeResponse>>.Success(result);
    }

    public async Task<Result<FeeResponse>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var fee = await _uow.Repository<Fee>().GetByIdAsync(id, ct);
        if (fee is null) return Result<FeeResponse>.Failure(Error.NotFound("Fee"));
        var allowed = await FinanceRules.CanReadStudentFinanceAsync(_uow, _currentUser, fee.StudentId, ct);
        if (!allowed.IsSuccess) return Result<FeeResponse>.Failure(allowed.Error!);
        return Result<FeeResponse>.Success(await ToResponseAsync(_uow, fee, ct));
    }

    private async Task<Result> ValidateFeeAsync(
        int studentId, int academicYearId, string title, decimal amount, DateTime dueDate, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(title))
            return Result.Failure(Error.Validation("Fee title is required."));
        if (amount <= 0)
            return Result.Failure(Error.Validation("Fee amount must be greater than zero."));
        if (dueDate == default)
            return Result.Failure(Error.Validation("Fee due date is required."));
        if (await _uow.Repository<Student>().GetByIdAsync(studentId, ct) is null)
            return Result.Failure(Error.NotFound("Student"));
        if (await _uow.Repository<AcademicYear>().GetByIdAsync(academicYearId, ct) is null)
            return Result.Failure(Error.NotFound("Academic year"));
        return Result.Success();
    }

    public async Task<Result<FeeResponse>> CreateAsync(FeeCreateDto dto, CancellationToken ct = default)
    {
        var gate = FinanceRules.RequireManager(_currentUser);
        if (!gate.IsSuccess) return Result<FeeResponse>.Failure(gate.Error!);
        var valid = await ValidateFeeAsync(dto.StudentId, dto.AcademicYearId, dto.Title, dto.Amount, dto.DueDate, ct);
        if (!valid.IsSuccess) return Result<FeeResponse>.Failure(valid.Error!);

        var fee = new Fee
        {
            StudentId = dto.StudentId,
            AcademicYearId = dto.AcademicYearId,
            Title = dto.Title.Trim(),
            Amount = dto.Amount,
            DueDate = dto.DueDate.Date,
            Notes = string.IsNullOrWhiteSpace(dto.Notes) ? null : dto.Notes.Trim(),
            IsActive = true
        };
        await _uow.Repository<Fee>().AddAsync(fee, ct);
        await _uow.SaveChangesAsync(ct);
        return Result<FeeResponse>.Success(await ToResponseAsync(_uow, fee, ct));
    }

    public async Task<Result<FeeResponse>> UpdateAsync(int id, FeeUpdateDto dto, CancellationToken ct = default)
    {
        var gate = FinanceRules.RequireManager(_currentUser);
        if (!gate.IsSuccess) return Result<FeeResponse>.Failure(gate.Error!);
        var fee = await _uow.Repository<Fee>().GetByIdAsync(id, ct);
        if (fee is null) return Result<FeeResponse>.Failure(Error.NotFound("Fee"));
        var valid = await ValidateFeeAsync(dto.StudentId, dto.AcademicYearId, dto.Title, dto.Amount, dto.DueDate, ct);
        if (!valid.IsSuccess) return Result<FeeResponse>.Failure(valid.Error!);

        var payments = await _uow.Repository<Payment>().FindAsync(p => p.FeeId == id, ct);
        var paid = payments.Sum(p => p.Amount);
        if (dto.Amount < paid)
            return Result<FeeResponse>.Failure(Error.Validation(
                $"Fee amount cannot be less than the amount already paid ({paid})."));
        if (payments.Count > 0 && (dto.StudentId != fee.StudentId || dto.AcademicYearId != fee.AcademicYearId))
            return Result<FeeResponse>.Failure(Error.Conflict(
                "A fee with payments cannot be moved to another student or academic year."));

        fee.StudentId = dto.StudentId;
        fee.AcademicYearId = dto.AcademicYearId;
        fee.Title = dto.Title.Trim();
        fee.Amount = dto.Amount;
        fee.DueDate = dto.DueDate.Date;
        fee.Notes = string.IsNullOrWhiteSpace(dto.Notes) ? null : dto.Notes.Trim();
        fee.IsActive = dto.IsActive;
        _uow.Repository<Fee>().Update(fee);
        await _uow.SaveChangesAsync(ct);
        return Result<FeeResponse>.Success(await ToResponseAsync(_uow, fee, ct));
    }

    /// <summary>A fee with payments is never hard-deleted: DELETE deactivates
    /// it so the payment history stays. A fee without payments is removed.</summary>
    public async Task<Result> DeleteAsync(int id, CancellationToken ct = default)
    {
        var gate = FinanceRules.RequireManager(_currentUser);
        if (!gate.IsSuccess) return gate;
        var fee = await _uow.Repository<Fee>().GetByIdAsync(id, ct);
        if (fee is null) return Result.Failure(Error.NotFound("Fee"));
        if (await _uow.Repository<Payment>().AnyAsync(p => p.FeeId == id, ct))
        {
            fee.IsActive = false;
            _uow.Repository<Fee>().Update(fee);
        }
        else
        {
            _uow.Repository<Fee>().Remove(fee);
        }
        await _uow.SaveChangesAsync(ct);
        return Result.Success();
    }
}

public sealed class PaymentService : IPaymentService
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public PaymentService(IUnitOfWork uow, ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    internal static async Task<PaymentResponse> ToResponseAsync(IUnitOfWork uow, Payment payment, CancellationToken ct)
    {
        var fee = await uow.Repository<Fee>().GetByIdAsync(payment.FeeId, ct);
        string studentName = string.Empty;
        if (fee is not null)
        {
            var student = await uow.Repository<Student>().GetByIdAsync(fee.StudentId, ct);
            studentName = student?.FullName ?? string.Empty;
        }
        return new PaymentResponse
        {
            Id = payment.Id,
            FeeId = payment.FeeId,
            FeeTitle = fee?.Title ?? string.Empty,
            StudentId = fee?.StudentId ?? 0,
            StudentName = studentName,
            Amount = payment.Amount,
            PaymentDate = payment.PaymentDate,
            Method = payment.Method.ToString(),
            Reference = payment.Reference,
            Notes = payment.Notes,
            CreatedAt = payment.CreatedAt
        };
    }

    public async Task<Result<List<PaymentResponse>>> GetAllAsync(
        int? feeId = null, int? studentId = null, CancellationToken ct = default)
    {
        if (studentId is not null)
        {
            var allowed = await FinanceRules.CanReadStudentFinanceAsync(_uow, _currentUser, studentId.Value, ct);
            if (!allowed.IsSuccess) return Result<List<PaymentResponse>>.Failure(allowed.Error!);
        }
        var visibleStudentIds = await FinanceRules.VisibleFinanceStudentIdsAsync(_uow, _currentUser, ct);
        if (visibleStudentIds is not null && visibleStudentIds.Count == 0 && !_currentUser.IsParent && !_currentUser.IsStudent)
            return Result<List<PaymentResponse>>.Failure(
                Error.Forbidden("Teachers and Student Affairs cannot access fees or payments."));

        var fees = await _uow.Repository<Fee>().GetAllAsync(ct);
        var visibleFeeIds = fees
            .Where(f => visibleStudentIds is null || visibleStudentIds.Contains(f.StudentId))
            .Where(f => studentId is null || f.StudentId == studentId.Value)
            .Select(f => f.Id).ToHashSet();
        if (feeId is not null && !visibleFeeIds.Contains(feeId.Value))
        {
            // The fee exists but belongs to someone else (or does not exist):
            // answer like the fee read does, never leak another student's payments.
            var fee = await _uow.Repository<Fee>().GetByIdAsync(feeId.Value, ct);
            if (fee is null) return Result<List<PaymentResponse>>.Failure(Error.NotFound("Fee"));
            var allowed = await FinanceRules.CanReadStudentFinanceAsync(_uow, _currentUser, fee.StudentId, ct);
            if (!allowed.IsSuccess) return Result<List<PaymentResponse>>.Failure(allowed.Error!);
        }

        var all = await _uow.Repository<Payment>().GetAllAsync(ct);
        var result = new List<PaymentResponse>();
        foreach (var payment in all
                     .Where(p => visibleFeeIds.Contains(p.FeeId))
                     .Where(p => feeId is null || p.FeeId == feeId.Value)
                     .OrderByDescending(p => p.PaymentDate).ThenByDescending(p => p.Id))
            result.Add(await ToResponseAsync(_uow, payment, ct));
        return Result<List<PaymentResponse>>.Success(result);
    }

    public async Task<Result<PaymentResponse>> CreateAsync(PaymentCreateDto dto, CancellationToken ct = default)
    {
        var gate = FinanceRules.RequireManager(_currentUser);
        if (!gate.IsSuccess) return Result<PaymentResponse>.Failure(gate.Error!);
        if (dto.Amount <= 0)
            return Result<PaymentResponse>.Failure(Error.Validation("Payment amount must be greater than zero."));
        if (dto.PaymentDate == default)
            return Result<PaymentResponse>.Failure(Error.Validation("Payment date is required."));
        if (dto.PaymentDate.Date > DateTime.UtcNow.Date)
            return Result<PaymentResponse>.Failure(Error.Validation("Cannot record a payment for a future date."));
        if (!Enum.TryParse<PaymentMethod>(dto.Method, true, out var method))
            return Result<PaymentResponse>.Failure(Error.Validation(
                $"Unknown payment method '{dto.Method}'. Use Cash, Card or Transfer."));

        var fee = await _uow.Repository<Fee>().GetByIdAsync(dto.FeeId, ct);
        if (fee is null) return Result<PaymentResponse>.Failure(Error.NotFound("Fee"));
        if (!fee.IsActive)
            return Result<PaymentResponse>.Failure(Error.Conflict("Cannot record a payment for an inactive fee."));

        var payments = await _uow.Repository<Payment>().FindAsync(p => p.FeeId == fee.Id, ct);
        var remaining = fee.Amount - payments.Sum(p => p.Amount);
        if (dto.Amount > remaining)
            return Result<PaymentResponse>.Failure(Error.Validation(
                $"Payment amount cannot exceed the remaining balance ({remaining})."));

        var payment = new Payment
        {
            FeeId = fee.Id,
            Amount = dto.Amount,
            PaymentDate = dto.PaymentDate.Date,
            Method = method,
            Reference = string.IsNullOrWhiteSpace(dto.Reference) ? null : dto.Reference.Trim(),
            Notes = string.IsNullOrWhiteSpace(dto.Notes) ? null : dto.Notes.Trim()
        };
        await _uow.Repository<Payment>().AddAsync(payment, ct);
        await _uow.SaveChangesAsync(ct);
        return Result<PaymentResponse>.Success(await ToResponseAsync(_uow, payment, ct));
    }
}
