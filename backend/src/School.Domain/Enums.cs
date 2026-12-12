namespace School.Domain;

public enum AcademicYearStatus
{
    Planned = 0,
    Active = 1,
    Cancelled = 2,
    Completed = 3
}

public enum Gender
{
    Male = 0,
    Female = 1
}

public enum EnrollmentStatus
{
    Active = 0,
    Transferred = 1,
    Withdrawn = 2
}

public enum AttendanceStatus
{
    Present = 0,
    Absent = 1,
    Late = 2,
    Excused = 3
}

public enum UserRole
{
    Admin = 0,
    Teacher = 1,
    Student = 2,
    Parent = 3,
    Affairs = 4,
    Accountant = 5
}

public enum PaymentMethod
{
    Cash = 0,
    Card = 1,
    Transfer = 2
}

public enum NotificationType
{
    Absence = 0,
    Grade = 1,
    Announcement = 2,
    Fee = 3
}

public enum FeeStatus
{
    Paid = 0,
    Partial = 1,
    Unpaid = 2,
    Overdue = 3
}

public enum AnnouncementAudience
{
    All = 0,
    Teachers = 1,
    Students = 2,
    Parents = 3
}
