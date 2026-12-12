using Microsoft.EntityFrameworkCore;
using School.Domain.Entities;

namespace School.Infrastructure.Persistence;

public sealed class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<AcademicYear> AcademicYears => Set<AcademicYear>();
    public DbSet<EducationalStage> EducationalStages => Set<EducationalStage>();
    public DbSet<GradeLevel> GradeLevels => Set<GradeLevel>();
    public DbSet<Subject> Subjects => Set<Subject>();
    public DbSet<GradeSubject> GradeSubjects => Set<GradeSubject>();
    public DbSet<Student> Students => Set<Student>();
    public DbSet<Parent> Parents => Set<Parent>();
    public DbSet<StudentParent> StudentParents => Set<StudentParent>();
    public DbSet<Teacher> Teachers => Set<Teacher>();
    public DbSet<SchoolClass> Classes => Set<SchoolClass>();
    public DbSet<StudentEnrollment> Enrollments => Set<StudentEnrollment>();
    public DbSet<TeachingAssignment> TeachingAssignments => Set<TeachingAssignment>();
    public DbSet<Attendance> Attendances => Set<Attendance>();
    public DbSet<Assessment> Assessments => Set<Assessment>();
    public DbSet<StudentGrade> Grades => Set<StudentGrade>();
    public DbSet<TimetableEntry> TimetableEntries => Set<TimetableEntry>();
    public DbSet<Announcement> Announcements => Set<Announcement>();
    public DbSet<AppUser> Users => Set<AppUser>();
    public DbSet<AffairsPermissions> AffairsPermissions => Set<AffairsPermissions>();
    public DbSet<PasswordResetToken> PasswordResetTokens => Set<PasswordResetToken>();
    public DbSet<Fee> Fees => Set<Fee>();
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<Notification> Notifications => Set<Notification>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // AcademicYear: unique name, one Active year is enforced in the service.
        modelBuilder.Entity<AcademicYear>(b =>
        {
            b.Property(y => y.Name).IsRequired().HasMaxLength(50);
            b.HasIndex(y => y.Name).IsUnique();
        });

        modelBuilder.Entity<EducationalStage>(b =>
        {
            b.Property(s => s.Name).IsRequired().HasMaxLength(100);
            b.HasIndex(s => s.Name).IsUnique();
        });

        // Grade name is unique only inside its stage.
        modelBuilder.Entity<GradeLevel>(b =>
        {
            b.Property(g => g.Name).IsRequired().HasMaxLength(100);
            b.HasIndex(g => new { g.EducationalStageId, g.Name }).IsUnique();
            b.HasOne(g => g.EducationalStage).WithMany(s => s.GradeLevels)
                .HasForeignKey(g => g.EducationalStageId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Subject>(b =>
        {
            b.Property(s => s.Name).IsRequired().HasMaxLength(100);
            b.HasIndex(s => s.Name).IsUnique();
        });

        // A subject is allocated to one grade in one year — unique triple.
        modelBuilder.Entity<GradeSubject>(b =>
        {
            b.HasIndex(gs => new { gs.SubjectId, gs.GradeLevelId, gs.AcademicYearId }).IsUnique();
            b.HasOne(gs => gs.Subject).WithMany(s => s.GradeSubjects)
                .HasForeignKey(gs => gs.SubjectId).OnDelete(DeleteBehavior.Restrict);
            b.HasOne(gs => gs.GradeLevel).WithMany(g => g.GradeSubjects)
                .HasForeignKey(gs => gs.GradeLevelId).OnDelete(DeleteBehavior.Restrict);
            b.HasOne(gs => gs.AcademicYear).WithMany(y => y.GradeSubjects)
                .HasForeignKey(gs => gs.AcademicYearId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Student>(b =>
        {
            b.Property(s => s.FullName).IsRequired().HasMaxLength(200);
            b.Property(s => s.Address).HasMaxLength(500);
            b.Property(s => s.PhoneNumber).HasMaxLength(20);
        });

        modelBuilder.Entity<Parent>(b =>
        {
            b.Property(p => p.FullName).IsRequired().HasMaxLength(200);
            b.Property(p => p.PhoneNumber).HasMaxLength(20);
            b.Property(p => p.Email).HasMaxLength(200);
            b.Property(p => p.Address).HasMaxLength(500);
        });

        // One link per student+parent pair.
        modelBuilder.Entity<StudentParent>(b =>
        {
            b.HasIndex(sp => new { sp.StudentId, sp.ParentId }).IsUnique();
            b.Property(sp => sp.RelationshipType).HasMaxLength(50);
            b.HasOne(sp => sp.Student).WithMany(s => s.StudentParents)
                .HasForeignKey(sp => sp.StudentId).OnDelete(DeleteBehavior.Restrict);
            b.HasOne(sp => sp.Parent).WithMany(p => p.StudentParents)
                .HasForeignKey(sp => sp.ParentId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Teacher>(b =>
        {
            b.Property(t => t.FullName).IsRequired().HasMaxLength(200);
            b.Property(t => t.Address).HasMaxLength(500);
            b.Property(t => t.PhoneNumber).IsRequired().HasMaxLength(20);
            b.HasIndex(t => t.PhoneNumber).IsUnique();
        });

        // Class name is unique inside its grade + year.
        modelBuilder.Entity<SchoolClass>(b =>
        {
            b.Property(c => c.Name).IsRequired().HasMaxLength(50);
            b.HasIndex(c => new { c.GradeLevelId, c.AcademicYearId, c.Name }).IsUnique();
            b.HasOne(c => c.AcademicYear).WithMany(y => y.Classes)
                .HasForeignKey(c => c.AcademicYearId).OnDelete(DeleteBehavior.Restrict);
            b.HasOne(c => c.GradeLevel).WithMany(g => g.Classes)
                .HasForeignKey(c => c.GradeLevelId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<StudentEnrollment>(b =>
        {
            // One ACTIVE enrollment per student per year is a business rule
            // enforced in the service (a filtered unique index would also
            // work, but keeping it in the service keeps the rule visible).
            b.HasIndex(e => new { e.StudentId, e.AcademicYearId, e.Status });
            b.HasOne(e => e.Student).WithMany(s => s.Enrollments)
                .HasForeignKey(e => e.StudentId).OnDelete(DeleteBehavior.Restrict);
            b.HasOne(e => e.Class).WithMany(c => c.Enrollments)
                .HasForeignKey(e => e.ClassId).OnDelete(DeleteBehavior.Restrict);
            b.HasOne(e => e.AcademicYear).WithMany(y => y.Enrollments)
                .HasForeignKey(e => e.AcademicYearId).OnDelete(DeleteBehavior.Restrict);
        });

        // A duplicate ACTIVE assignment for the same teacher+class+subject is
        // a business rule: history rows (ended assignments) share the same
        // triple, so the database keeps a plain index and the service enforces it.
        modelBuilder.Entity<TeachingAssignment>(b =>
        {
            b.HasIndex(a => new { a.TeacherId, a.ClassId, a.GradeSubjectId });
            b.HasOne(a => a.Teacher).WithMany(t => t.TeachingAssignments)
                .HasForeignKey(a => a.TeacherId).OnDelete(DeleteBehavior.Restrict);
            b.HasOne(a => a.Class).WithMany(c => c.TeachingAssignments)
                .HasForeignKey(a => a.ClassId).OnDelete(DeleteBehavior.Restrict);
            b.HasOne(a => a.GradeSubject).WithMany(gs => gs.TeachingAssignments)
                .HasForeignKey(a => a.GradeSubjectId).OnDelete(DeleteBehavior.Restrict);
        });

        // One attendance row per student per day.
        modelBuilder.Entity<Attendance>(b =>
        {
            b.HasIndex(a => new { a.StudentEnrollmentId, a.Date }).IsUnique();
            b.Property(a => a.Notes).HasMaxLength(500);
            b.HasOne(a => a.StudentEnrollment).WithMany(e => e.Attendances)
                .HasForeignKey(a => a.StudentEnrollmentId).OnDelete(DeleteBehavior.Restrict);
            b.HasOne(a => a.RecordedByTeacher).WithMany(t => t.RecordedAttendances)
                .HasForeignKey(a => a.RecordedByTeacherId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Assessment>(b =>
        {
            b.Property(a => a.Name).IsRequired().HasMaxLength(200);
            b.Property(a => a.MaxScore).HasPrecision(5, 2);
            b.HasOne(a => a.GradeSubject).WithMany(gs => gs.Assessments)
                .HasForeignKey(a => a.GradeSubjectId).OnDelete(DeleteBehavior.Restrict);
            b.HasOne(a => a.Class).WithMany(c => c.Assessments)
                .HasForeignKey(a => a.ClassId).OnDelete(DeleteBehavior.Restrict);
        });

        // One grade per student per assessment; Score <= MaxScore is enforced in the service.
        modelBuilder.Entity<StudentGrade>(b =>
        {
            b.HasIndex(g => new { g.AssessmentId, g.StudentEnrollmentId }).IsUnique();
            b.Property(g => g.Score).HasPrecision(5, 2);
            b.Property(g => g.Notes).HasMaxLength(500);
            b.HasOne(g => g.Assessment).WithMany(a => a.Grades)
                .HasForeignKey(g => g.AssessmentId).OnDelete(DeleteBehavior.Restrict);
            b.HasOne(g => g.StudentEnrollment).WithMany(e => e.Grades)
                .HasForeignKey(g => g.StudentEnrollmentId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<TimetableEntry>(b =>
        {
            b.HasIndex(t => new { t.TeacherId, t.DayOfWeek });
            b.HasIndex(t => new { t.ClassId, t.DayOfWeek });
            b.Property(t => t.Room).HasMaxLength(50);
            b.HasOne(t => t.Class).WithMany(c => c.TimetableEntries)
                .HasForeignKey(t => t.ClassId).OnDelete(DeleteBehavior.Restrict);
            b.HasOne(t => t.GradeSubject).WithMany(gs => gs.TimetableEntries)
                .HasForeignKey(t => t.GradeSubjectId).OnDelete(DeleteBehavior.Restrict);
            b.HasOne(t => t.Teacher).WithMany(te => te.TimetableEntries)
                .HasForeignKey(t => t.TeacherId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Announcement>(b =>
        {
            b.Property(a => a.Title).IsRequired().HasMaxLength(200);
            b.Property(a => a.Body).IsRequired();
            b.HasOne(a => a.AcademicYear).WithMany(y => y.Announcements)
                .HasForeignKey(a => a.AcademicYearId).OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<AppUser>(b =>
        {
            b.Property(u => u.FullName).IsRequired().HasMaxLength(200);
            b.Property(u => u.Email).IsRequired().HasMaxLength(200);
            b.HasIndex(u => u.Email).IsUnique();
            b.Property(u => u.PasswordHash).IsRequired();
            b.HasOne(u => u.LinkedStudent).WithMany()
                .HasForeignKey(u => u.LinkedStudentId).OnDelete(DeleteBehavior.SetNull);
            b.HasOne(u => u.LinkedTeacher).WithMany()
                .HasForeignKey(u => u.LinkedTeacherId).OnDelete(DeleteBehavior.SetNull);
            b.HasOne(u => u.LinkedParent).WithMany()
                .HasForeignKey(u => u.LinkedParentId).OnDelete(DeleteBehavior.SetNull);
        });

        // One permission row per Affairs user; defaults live on the entity.
        modelBuilder.Entity<AffairsPermissions>(b =>
        {
            b.HasIndex(p => p.UserId).IsUnique();
            b.HasOne(p => p.User).WithMany()
                .HasForeignKey(p => p.UserId).OnDelete(DeleteBehavior.Restrict);
        });

        // Reset tokens are looked up by value and expire after 1 hour.
        modelBuilder.Entity<PasswordResetToken>(b =>
        {
            b.HasIndex(t => t.Token).IsUnique();
            b.Property(t => t.Token).IsRequired().HasMaxLength(200);
            b.HasOne(t => t.User).WithMany()
                .HasForeignKey(t => t.UserId).OnDelete(DeleteBehavior.Restrict);
        });
        // Fees are financial history: Restrict deletes so a student/year with
        // fees cannot disappear. One tuition-style fee per student+year+title.
        modelBuilder.Entity<Fee>(b =>
        {
            b.Property(f => f.Title).IsRequired().HasMaxLength(200);
            b.Property(f => f.Amount).HasPrecision(12, 2);
            b.Property(f => f.Notes).HasMaxLength(500);
            b.HasIndex(f => new { f.StudentId, f.AcademicYearId, f.Title }).IsUnique();
            b.HasIndex(f => new { f.AcademicYearId, f.DueDate });
            b.HasOne(f => f.Student).WithMany(s => s.Fees)
                .HasForeignKey(f => f.StudentId).OnDelete(DeleteBehavior.Restrict);
            b.HasOne(f => f.AcademicYear).WithMany(y => y.Fees)
                .HasForeignKey(f => f.AcademicYearId).OnDelete(DeleteBehavior.Restrict);
        });

        // Payments are append-only history against a fee.
        modelBuilder.Entity<Payment>(b =>
        {
            b.Property(p => p.Amount).HasPrecision(12, 2);
            b.Property(p => p.Reference).HasMaxLength(100);
            b.Property(p => p.Notes).HasMaxLength(500);
            b.HasIndex(p => new { p.FeeId, p.PaymentDate });
            b.HasOne(p => p.Fee).WithMany(f => f.Payments)
                .HasForeignKey(p => p.FeeId).OnDelete(DeleteBehavior.Restrict);
        });

        // Notifications are read most-recent-first per parent/student.
        modelBuilder.Entity<Notification>(b =>
        {
            b.Property(n => n.Title).IsRequired().HasMaxLength(200);
            b.Property(n => n.Body).IsRequired().HasMaxLength(1000);
            b.HasIndex(n => new { n.ParentId, n.IsRead, n.CreatedAt });
            b.HasIndex(n => new { n.StudentId, n.CreatedAt });
            b.HasOne(n => n.Parent).WithMany(p => p.Notifications)
                .HasForeignKey(n => n.ParentId).OnDelete(DeleteBehavior.Restrict);
            b.HasOne(n => n.Student).WithMany(s => s.Notifications)
                .HasForeignKey(n => n.StudentId).OnDelete(DeleteBehavior.Restrict);
        });

    }
}