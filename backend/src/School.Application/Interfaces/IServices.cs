using School.Application.Common;
using School.Application.DTOs;

namespace School.Application.Interfaces;

public interface IAcademicYearService
{
    Task<Result<List<AcademicYearResponse>>> GetAllAsync(CancellationToken ct = default);
    Task<Result<AcademicYearResponse>> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Result<AcademicYearResponse>> CreateAsync(AcademicYearCreateDto dto, CancellationToken ct = default);
    Task<Result<AcademicYearResponse>> UpdateAsync(int id, AcademicYearUpdateDto dto, CancellationToken ct = default);
    Task<Result<AcademicYearResponse>> ActivateAsync(int id, CancellationToken ct = default);
    Task<Result> DeleteAsync(int id, CancellationToken ct = default);
}

public interface IStageService
{
    Task<Result<List<StageResponse>>> GetAllAsync(CancellationToken ct = default);
    Task<Result<StageResponse>> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Result<StageResponse>> CreateAsync(StageCreateDto dto, CancellationToken ct = default);
    Task<Result<StageResponse>> UpdateAsync(int id, StageCreateDto dto, CancellationToken ct = default);
    Task<Result<StageResponse>> SetActiveAsync(int id, bool isActive, CancellationToken ct = default);
}

public interface IGradeLevelService
{
    Task<Result<List<GradeLevelResponse>>> GetAllAsync(int? stageId = null, CancellationToken ct = default);
    Task<Result<GradeLevelResponse>> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Result<GradeLevelResponse>> CreateAsync(GradeLevelCreateDto dto, CancellationToken ct = default);
    Task<Result<GradeLevelResponse>> UpdateAsync(int id, GradeLevelCreateDto dto, CancellationToken ct = default);
    Task<Result<GradeLevelResponse>> SetActiveAsync(int id, bool isActive, CancellationToken ct = default);
}

public interface ISubjectService
{
    Task<Result<List<SubjectResponse>>> GetAllAsync(CancellationToken ct = default);
    Task<Result<SubjectResponse>> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Result<SubjectResponse>> CreateAsync(SubjectCreateDto dto, CancellationToken ct = default);
    Task<Result<SubjectResponse>> UpdateAsync(int id, SubjectCreateDto dto, CancellationToken ct = default);
    Task<Result<SubjectResponse>> SetActiveAsync(int id, bool isActive, CancellationToken ct = default);
}

public interface IGradeSubjectService
{
    Task<Result<List<GradeSubjectResponse>>> GetAllAsync(int? gradeLevelId = null, int? academicYearId = null, CancellationToken ct = default);
    Task<Result<GradeSubjectResponse>> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Result<GradeSubjectResponse>> CreateAsync(GradeSubjectCreateDto dto, CancellationToken ct = default);
    Task<Result> DeleteAsync(int id, CancellationToken ct = default);
}

public interface IStudentService
{
    Task<Result<PagedResult<StudentResponse>>> GetPagedAsync(int page = 1, int pageSize = 20, CancellationToken ct = default);
    Task<Result<List<StudentResponse>>> GetAllAsync(CancellationToken ct = default);
    Task<Result<StudentResponse>> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Result<StudentResponse>> CreateAsync(StudentCreateDto dto, CancellationToken ct = default);
    Task<Result<StudentResponse>> UpdateAsync(int id, StudentUpdateDto dto, CancellationToken ct = default);
    Task<Result<StudentResponse>> SetActiveAsync(int id, bool isActive, CancellationToken ct = default);
}

public interface IParentService
{
    Task<Result<List<ParentResponse>>> GetAllAsync(CancellationToken ct = default);
    Task<Result<ParentResponse>> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Result<ParentResponse>> CreateAsync(ParentCreateDto dto, CancellationToken ct = default);
    Task<Result<ParentResponse>> UpdateAsync(int id, ParentCreateDto dto, CancellationToken ct = default);
    Task<Result> LinkToStudentAsync(LinkParentDto dto, CancellationToken ct = default);
    Task<Result> UnlinkFromStudentAsync(int studentId, int parentId, CancellationToken ct = default);
    Task<Result<List<StudentResponse>>> GetChildrenAsync(int parentId, CancellationToken ct = default);
    Task<Result<List<StudentParentResponse>>> GetLinksAsync(CancellationToken ct = default);
    Task<Result<StudentParentResponse>> GetLinkByIdAsync(int id, CancellationToken ct = default);
    Task<Result<StudentParentResponse>> CreateLinkAsync(LinkParentDto dto, CancellationToken ct = default);
    Task<Result> DeleteLinkAsync(int id, CancellationToken ct = default);
}

public interface ITeacherService
{
    Task<Result<List<TeacherResponse>>> GetAllAsync(CancellationToken ct = default);
    Task<Result<TeacherResponse>> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Result<TeacherResponse>> CreateAsync(TeacherCreateDto dto, CancellationToken ct = default);
    Task<Result<TeacherResponse>> UpdateAsync(int id, TeacherUpdateDto dto, CancellationToken ct = default);
    /// <summary>Deactivates the teacher AND ends their active assignments (keeps history).</summary>
    Task<Result<TeacherResponse>> DeactivateAsync(int id, CancellationToken ct = default);
}

public interface IClassService
{
    Task<Result<List<ClassResponse>>> GetAllAsync(int? academicYearId = null, CancellationToken ct = default);
    Task<Result<ClassResponse>> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Result<ClassResponse>> CreateAsync(ClassCreateDto dto, CancellationToken ct = default);
    Task<Result<ClassResponse>> UpdateAsync(int id, ClassCreateDto dto, CancellationToken ct = default);
    Task<Result<ClassResponse>> SetActiveAsync(int id, bool isActive, CancellationToken ct = default);
    Task<Result<List<StudentResponse>>> GetStudentsAsync(int classId, CancellationToken ct = default);
}

public interface IEnrollmentService
{
    Task<Result<List<EnrollmentResponse>>> GetAllAsync(int? classId = null, int? studentId = null, CancellationToken ct = default);
    Task<Result<EnrollmentResponse>> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Result<EnrollmentResponse>> EnrollAsync(EnrollmentCreateDto dto, CancellationToken ct = default);
    Task<Result<EnrollmentResponse>> TransferAsync(int enrollmentId, TransferDto dto, CancellationToken ct = default);
    Task<Result<EnrollmentResponse>> WithdrawAsync(int enrollmentId, CancellationToken ct = default);
}

public interface IAssignmentService
{
    Task<Result<List<AssignmentResponse>>> GetAllAsync(int? teacherId = null, int? classId = null, CancellationToken ct = default);
    Task<Result<AssignmentResponse>> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Result<AssignmentResponse>> CreateAsync(AssignmentCreateDto dto, CancellationToken ct = default);
    Task<Result<AssignmentResponse>> EndAsync(int id, CancellationToken ct = default);
}

public interface IAttendanceService
{
    Task<Result<List<AttendanceResponse>>> GetAllAsync(DateTime? date = null, CancellationToken ct = default);
    Task<Result<List<AttendanceResponse>>> GetByClassAsync(int classId, DateTime date, CancellationToken ct = default);
    Task<Result<List<AttendanceResponse>>> GetByStudentAsync(int studentId, CancellationToken ct = default);
    Task<Result<AttendanceResponse>> RecordAsync(AttendanceCreateDto dto, CancellationToken ct = default);
    Task<Result<List<AttendanceResponse>>> RecordBulkAsync(BulkAttendanceDto dto, CancellationToken ct = default);
}

public interface IAssessmentService
{
    Task<Result<List<AssessmentResponse>>> GetAllAsync(int? classId = null, CancellationToken ct = default);
    Task<Result<AssessmentResponse>> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Result<AssessmentResponse>> CreateAsync(AssessmentCreateDto dto, CancellationToken ct = default);
    Task<Result> DeleteAsync(int id, CancellationToken ct = default);
}

public interface IGradeService
{
    Task<Result<List<GradeResponse>>> GetAllAsync(CancellationToken ct = default);
    Task<Result<List<GradeResponse>>> GetByAssessmentAsync(int assessmentId, CancellationToken ct = default);
    Task<Result<List<GradeResponse>>> GetByStudentAsync(int studentId, CancellationToken ct = default);
    Task<Result<GradeResponse>> RecordAsync(GradeCreateDto dto, CancellationToken ct = default);
    Task<Result<GradeResponse>> UpdateAsync(int id, decimal score, string? notes, CancellationToken ct = default);
}

public interface ITimetableService
{
    Task<Result<List<TimetableResponse>>> GetAllAsync(CancellationToken ct = default);
    Task<Result<List<TimetableResponse>>> GetByClassAsync(int classId, CancellationToken ct = default);
    Task<Result<List<TimetableResponse>>> GetByTeacherAsync(int teacherId, CancellationToken ct = default);
    Task<Result<TimetableResponse>> CreateAsync(TimetableCreateDto dto, CancellationToken ct = default);
    Task<Result> DeleteAsync(int id, CancellationToken ct = default);
}

public interface IAnnouncementService
{
    Task<Result<List<AnnouncementResponse>>> GetAllAsync(string? audience = null, CancellationToken ct = default);
    Task<Result<AnnouncementResponse>> CreateAsync(AnnouncementCreateDto dto, CancellationToken ct = default);
    Task<Result> DeleteAsync(int id, CancellationToken ct = default);
}

public interface IAuthService
{
    Task<Result<LoginResponse>> LoginAsync(LoginRequest request, CancellationToken ct = default);
    Task<Result<RegisterResponse>> RegisterAsync(RegisterRequest request, CancellationToken ct = default);
    Task<Result<List<UserResponse>>> GetUsersAsync(CancellationToken ct = default);
    Task<Result<UserResponse>> SetUserActiveAsync(int id, bool isActive, CancellationToken ct = default);
    Task<Result<ResetPasswordResponse>> ResetUserPasswordAsync(int id, CancellationToken ct = default);
    Task<Result> DeleteUserAsync(int id, CancellationToken ct = default);
    Task<Result> ChangePasswordAsync(ChangePasswordRequest request, CancellationToken ct = default);
    Task<Result> ForgotPasswordAsync(ForgotPasswordRequest request, CancellationToken ct = default);
    Task<Result> ResetPasswordAsync(ResetPasswordRequest request, CancellationToken ct = default);
    Task<Result<AffairsPermissionsDto>> GetAffairsPermissionsAsync(int userId, CancellationToken ct = default);
    Task<Result<AffairsPermissionsDto>> UpdateAffairsPermissionsAsync(int userId, AffairsPermissionsUpdateDto dto, CancellationToken ct = default);
}

public interface IFeeService
{
    Task<Result<List<FeeResponse>>> GetAllAsync(int? studentId = null, int? academicYearId = null, CancellationToken ct = default);
    Task<Result<FeeResponse>> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Result<FeeResponse>> CreateAsync(FeeCreateDto dto, CancellationToken ct = default);
    Task<Result<FeeResponse>> UpdateAsync(int id, FeeUpdateDto dto, CancellationToken ct = default);
    Task<Result> DeleteAsync(int id, CancellationToken ct = default);
}

public interface IPaymentService
{
    Task<Result<List<PaymentResponse>>> GetAllAsync(int? feeId = null, int? studentId = null, CancellationToken ct = default);
    Task<Result<PaymentResponse>> CreateAsync(PaymentCreateDto dto, CancellationToken ct = default);
}

public interface INotificationService
{
    Task<Result<List<NotificationResponse>>> GetAllAsync(bool unreadOnly = false, CancellationToken ct = default);
    Task<Result<NotificationResponse>> MarkReadAsync(int id, CancellationToken ct = default);
    Task<Result> MarkAllReadAsync(CancellationToken ct = default);
}

public interface IReportService
{
    Task<Result<List<AttendanceReportRowDto>>> GetAttendanceReportAsync(CancellationToken ct = default);
    Task<Result<List<GradesReportRowDto>>> GetGradesReportAsync(CancellationToken ct = default);
    Task<Result<StudentsReportDto>> GetStudentsReportAsync(CancellationToken ct = default);
    Task<Result<FeesReportDto>> GetFeesReportAsync(CancellationToken ct = default);
    Task<Result<StudentResultsDto>> GetResultsAsync(int studentId, CancellationToken ct = default);
}

public interface IDashboardService
{
    Task<Result<AdminDashboardDto>> GetAdminDashboardAsync(CancellationToken ct = default);
    Task<Result<TeacherDashboardDto>> GetTeacherDashboardAsync(CancellationToken ct = default);
    Task<Result<StudentDashboardDto>> GetStudentDashboardAsync(CancellationToken ct = default);
    Task<Result<ParentDashboardDto>> GetParentDashboardAsync(CancellationToken ct = default);
    Task<Result<AffairsDashboardDto>> GetAffairsDashboardAsync(CancellationToken ct = default);
    Task<Result<AccountantDashboardDto>> GetAccountantDashboardAsync(CancellationToken ct = default);
}
