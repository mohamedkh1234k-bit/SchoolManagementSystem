namespace School.Application.DTOs;

public sealed class AdminDashboardDto
{
    public int TotalStudents { get; set; }
    public int TotalTeachers { get; set; }
    public int ActiveClasses { get; set; }
    public string? CurrentAcademicYear { get; set; }
    public int TotalParents { get; set; }
    public double AttendanceRate { get; set; }
    public int PresentToday { get; set; }
    public int AbsentToday { get; set; }
    public List<RecentActivityDto> RecentActivities { get; set; } = new();
}

public sealed class RecentActivityDto
{
    public string Description { get; set; } = string.Empty;
    public DateTime At { get; set; }
}

public sealed class TeacherDashboardDto
{
    public List<ClassResponse> MyClasses { get; set; } = new();
    public List<string> MySubjects { get; set; } = new();
    public List<TimetableResponse> TodaySchedule { get; set; } = new();
    public int TotalStudents { get; set; }
    public int AttendanceRecordedToday { get; set; }
}

public sealed class StudentDashboardDto
{
    public StudentResponse? Profile { get; set; }
    public string? ClassName { get; set; }
    public List<string> Subjects { get; set; } = new();
    public List<GradeResponse> Grades { get; set; } = new();
    public List<AttendanceResponse> Attendance { get; set; } = new();
    public List<TimetableResponse> Timetable { get; set; } = new();
}

public sealed class ChildSummaryDto
{
    public int StudentId { get; set; }
    public string StudentName { get; set; } = string.Empty;
    public string? ClassName { get; set; }
    public double AttendanceRate { get; set; }
    public double AverageScore { get; set; }
    public List<GradeResponse> RecentGrades { get; set; } = new();
    public List<AttendanceResponse> RecentAttendance { get; set; } = new();
    public List<TimetableResponse> Timetable { get; set; } = new();
}

public sealed class ParentDashboardDto
{
    public List<ChildSummaryDto> Children { get; set; } = new();
    public List<AnnouncementResponse> Announcements { get; set; } = new();
}

public sealed class AccountantDashboardDto
{
    public decimal TotalDue { get; set; }
    public decimal TotalCollected { get; set; }
    public decimal Outstanding { get; set; }
    public int OverdueCount { get; set; }
    public List<PaymentResponse> RecentPayments { get; set; } = new();
}

public sealed class AffairsDashboardDto
{
    public int TotalStudents { get; set; }
    public int ActiveEnrollments { get; set; }
    public int UnenrolledStudents { get; set; }
    public List<RecentActivityDto> RecentEnrollments { get; set; } = new();
}
