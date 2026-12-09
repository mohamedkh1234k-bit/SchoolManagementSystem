// Demo data store for the School Management System frontend.
// Implements the SAME REST contract as demo-api/server.js, in-memory in the
// browser, persisted to localStorage — so every button works offline.
// The seed data matches the demo API seed exactly.
(function (global) {
  'use strict';

  function mondayOfThisWeek() {
    const d = new Date();
    const diff = (d.getDay() + 6) % 7;
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() - diff);
  }
  function iso(d) { return d.toISOString().slice(0, 10); }
  function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }

  function buildSeed() {
    const mon = mondayOfThisWeek();
    const dates = [0, 1, 2, 3].map((n) => iso(addDays(mon, n))); // Mon..Thu this week
    const students = [
      { id: 1, fullName: 'Adam Mohamed', dateOfBirth: '2019-03-12', gender: 'Male', address: '12 Nile St, Tanta', phoneNumber: '01010000001', isActive: true },
      { id: 2, fullName: 'Laila Ahmed', dateOfBirth: '2019-05-04', gender: 'Female', address: '8 Tahrir St, Tanta', phoneNumber: '01010000002', isActive: true },
      { id: 3, fullName: 'Youssef Ali', dateOfBirth: '2019-01-22', gender: 'Male', address: '3 Station Rd, Tanta', phoneNumber: '01010000003', isActive: true },
      { id: 4, fullName: 'Mariam Hassan', dateOfBirth: '2019-08-30', gender: 'Female', address: '21 Garden Ave, Tanta', phoneNumber: '01010000004', isActive: true },
      { id: 5, fullName: 'Karim Omar', dateOfBirth: '2019-11-15', gender: 'Male', address: '5 School St, Tanta', phoneNumber: '01010000005', isActive: true },
      { id: 6, fullName: 'Jana Mostafa', dateOfBirth: '2019-04-09', gender: 'Female', address: '17 Peace St, Tanta', phoneNumber: '01010000006', isActive: true },
      { id: 7, fullName: 'Ziad Mahmoud', dateOfBirth: '2019-07-19', gender: 'Male', address: '9 El-Gomhoria St, Tanta', phoneNumber: '01010000007', isActive: true },
      { id: 8, fullName: 'Farida Adel', dateOfBirth: '2019-02-27', gender: 'Female', address: '44 Stadium Rd, Tanta', phoneNumber: '01010000008', isActive: true },
      { id: 9, fullName: 'Hamza Tarek', dateOfBirth: '2019-09-02', gender: 'Male', address: '2 Mosque St, Tanta', phoneNumber: '01010000009', isActive: true },
      { id: 10, fullName: 'Nour Samy', dateOfBirth: '2018-06-14', gender: 'Female', address: '30 El-Bahr St, Tanta', phoneNumber: '01010000010', isActive: true },
      { id: 11, fullName: 'Malak Sherif', dateOfBirth: '2018-10-08', gender: 'Female', address: '11 University St, Tanta', phoneNumber: '01010000011', isActive: true },
      { id: 12, fullName: 'Belal Hatem', dateOfBirth: '2018-12-25', gender: 'Male', address: '6 Canal St, Tanta', phoneNumber: '01010000012', isActive: true },
    ];
    const enrollments = [1, 2, 3, 4, 5, 6].map((sid, i) => ({ id: i + 1, studentId: sid, classId: 1, academicYearId: 1, enrollmentDate: '2025-09-01', status: 'Active' }))
      .concat([7, 8, 9].map((sid, i) => ({ id: 7 + i, studentId: sid, classId: 2, academicYearId: 1, enrollmentDate: '2025-09-01', status: 'Active' })))
      .concat([10, 11, 12].map((sid, i) => ({ id: 10 + i, studentId: sid, classId: 3, academicYearId: 1, enrollmentDate: '2025-09-01', status: 'Active' })));
    const attendance = [];
    let aid = 1;
    const absentSet = new Set(['3|' + dates[1], '8|' + dates[0], '10|' + dates[2]]);
    const lateSet = new Set(['5|' + dates[0], '11|' + dates[3], '2|' + dates[2]]);
    for (const e of enrollments) {
      for (const d of dates) {
        let status = 'Present';
        if (absentSet.has(e.studentId + '|' + d)) status = 'Absent';
        else if (lateSet.has(e.studentId + '|' + d)) status = 'Late';
        attendance.push({ id: aid++, studentEnrollmentId: e.id, date: d, status, notes: '', recordedByTeacherId: 1 });
      }
    }
    return {
      users: [
        { id: 1, email: 'admin@school.local', password: 'Admin123!', role: 'Admin', fullName: 'School Admin', linkedId: null, isActive: true, createdAt: '2025-08-20' },
        { id: 2, email: 'ahmed@school.local', password: 'Teacher123!', role: 'Teacher', fullName: 'Ahmed Hassan', linkedId: 1, isActive: true, createdAt: '2025-08-20' },
        { id: 3, email: 'sara@school.local', password: 'Teacher123!', role: 'Teacher', fullName: 'Sara Ali', linkedId: 2, isActive: true, createdAt: '2025-08-20' },
        { id: 4, email: 'omar@school.local', password: 'Teacher123!', role: 'Teacher', fullName: 'Omar Khaled', linkedId: 3, isActive: true, createdAt: '2025-08-20' },
        { id: 5, email: 'student1@school.local', password: 'Student123!', role: 'Student', fullName: 'Adam Mohamed', linkedId: 1, isActive: true, createdAt: '2025-08-20' },
        { id: 6, email: 'parent1@school.local', password: 'Parent123!', role: 'Parent', fullName: 'Mohamed Ali', linkedId: 1, isActive: true, createdAt: '2025-08-20' },
        { id: 7, email: 'parent2@school.local', password: 'Parent123!', role: 'Parent', fullName: 'Hala Mostafa', linkedId: 2, isActive: true, createdAt: '2025-08-20' },
        { id: 8, email: 'affairs@school.local', password: 'Affairs123!', role: 'Affairs', fullName: 'Student Affairs', linkedId: null, isActive: true, createdAt: '2025-08-20' },
      ],
      // Affairs permission flags, keyed by user id (defaults = contract defaults).
      affairsPermissions: { 8: Object.assign({}, DEFAULT_AFFAIRS_FLAGS) },
      // Forgot-password tokens: token -> { userId, expiresAt } (1h expiry).
      passwordResets: {},
      academicYears: [
        { id: 1, name: '2025-2026', startDate: '2025-09-01', endDate: '2026-06-30', status: 'Active' },
        { id: 2, name: '2026-2027', startDate: '2026-09-01', endDate: '2027-06-30', status: 'Planned' },
      ],
      stages: [
        { id: 1, name: 'Primary', isActive: true },
        { id: 2, name: 'Preparatory', isActive: true },
        { id: 3, name: 'Secondary', isActive: true },
      ],
      gradeLevels: [
        { id: 1, name: 'Grade 1', stageId: 1, isActive: true },
        { id: 2, name: 'Grade 2', stageId: 1, isActive: true },
        { id: 3, name: 'Grade 3', stageId: 1, isActive: true },
        { id: 4, name: 'Grade 4', stageId: 1, isActive: true },
        { id: 5, name: 'Grade 5', stageId: 1, isActive: true },
        { id: 6, name: 'Grade 6', stageId: 1, isActive: true },
        { id: 7, name: 'Grade 7', stageId: 2, isActive: true },
        { id: 8, name: 'Grade 8', stageId: 2, isActive: true },
        { id: 9, name: 'Grade 9', stageId: 2, isActive: true },
        { id: 10, name: 'Grade 10', stageId: 3, isActive: true },
        { id: 11, name: 'Grade 11', stageId: 3, isActive: true },
        { id: 12, name: 'Grade 12', stageId: 3, isActive: true },
      ],
      subjects: [
        { id: 1, name: 'Mathematics', isActive: true },
        { id: 2, name: 'English', isActive: true },
        { id: 3, name: 'Arabic', isActive: true },
        { id: 4, name: 'Science', isActive: true },
        { id: 5, name: 'History', isActive: true },
      ],
      gradeSubjects: [
        { id: 1, subjectId: 1, gradeLevelId: 1, academicYearId: 1 },
        { id: 2, subjectId: 2, gradeLevelId: 1, academicYearId: 1 },
        { id: 3, subjectId: 3, gradeLevelId: 1, academicYearId: 1 },
        { id: 4, subjectId: 4, gradeLevelId: 1, academicYearId: 1 },
        { id: 5, subjectId: 1, gradeLevelId: 2, academicYearId: 1 },
        { id: 6, subjectId: 2, gradeLevelId: 2, academicYearId: 1 },
        { id: 7, subjectId: 3, gradeLevelId: 2, academicYearId: 1 },
        { id: 8, subjectId: 4, gradeLevelId: 2, academicYearId: 1 },
        { id: 9, subjectId: 5, gradeLevelId: 2, academicYearId: 1 },
        { id: 10, subjectId: 1, gradeLevelId: 3, academicYearId: 1 },
        { id: 11, subjectId: 2, gradeLevelId: 3, academicYearId: 1 },
        { id: 12, subjectId: 3, gradeLevelId: 3, academicYearId: 1 },
        { id: 13, subjectId: 4, gradeLevelId: 3, academicYearId: 1 },
        { id: 14, subjectId: 5, gradeLevelId: 3, academicYearId: 1 },
      ],
      students,
      parents: [
        { id: 1, fullName: 'Mohamed Ali', phoneNumber: '01020000001', email: 'parent1@school.local', address: '12 Nile St, Tanta' },
        { id: 2, fullName: 'Hala Mostafa', phoneNumber: '01020000002', email: 'parent2@school.local', address: '21 Garden Ave, Tanta' },
      ],
      studentParents: [
        { id: 1, studentId: 1, parentId: 1, relationshipType: 'Father', isPrimaryContact: true, canReceiveNotifications: true },
        { id: 2, studentId: 2, parentId: 1, relationshipType: 'Father', isPrimaryContact: true, canReceiveNotifications: true },
        { id: 3, studentId: 4, parentId: 2, relationshipType: 'Mother', isPrimaryContact: true, canReceiveNotifications: true },
        { id: 4, studentId: 6, parentId: 2, relationshipType: 'Mother', isPrimaryContact: true, canReceiveNotifications: true },
      ],
      teachers: [
        { id: 1, fullName: 'Ahmed Hassan', address: '4 Teachers St, Tanta', phoneNumber: '01030000001', hireDate: '2020-09-01', isActive: true },
        { id: 2, fullName: 'Sara Ali', address: '9 Flower St, Tanta', phoneNumber: '01030000002', hireDate: '2021-09-01', isActive: true },
        { id: 3, fullName: 'Omar Khaled', address: '14 River Rd, Tanta', phoneNumber: '01030000003', hireDate: '2022-09-01', isActive: true },
      ],
      classes: [
        { id: 1, name: '1A', capacity: 30, academicYearId: 1, gradeLevelId: 1, isActive: true },
        { id: 2, name: '1B', capacity: 30, academicYearId: 1, gradeLevelId: 1, isActive: true },
        { id: 3, name: '2A', capacity: 25, academicYearId: 1, gradeLevelId: 2, isActive: true },
      ],
      enrollments,
      assignments: [
        { id: 1, teacherId: 1, classId: 1, gradeSubjectId: 1, assignedDate: '2025-09-01', endDate: null, isActive: true },
        { id: 2, teacherId: 1, classId: 2, gradeSubjectId: 1, assignedDate: '2025-09-01', endDate: null, isActive: true },
        { id: 3, teacherId: 2, classId: 1, gradeSubjectId: 2, assignedDate: '2025-09-01', endDate: null, isActive: true },
        { id: 4, teacherId: 2, classId: 3, gradeSubjectId: 6, assignedDate: '2025-09-01', endDate: null, isActive: true },
        { id: 5, teacherId: 3, classId: 1, gradeSubjectId: 4, assignedDate: '2025-09-01', endDate: null, isActive: true },
        { id: 6, teacherId: 3, classId: 3, gradeSubjectId: 8, assignedDate: '2025-09-01', endDate: null, isActive: true },
      ],
      attendance,
      assessments: [
        { id: 1, name: 'Math Quiz 1', gradeSubjectId: 1, classId: 1, assessmentDate: dates[1], maxScore: 20 },
        { id: 2, name: 'English Test 1', gradeSubjectId: 2, classId: 1, assessmentDate: dates[2], maxScore: 30 },
      ],
      grades: [
        { id: 1, assessmentId: 1, studentEnrollmentId: 1, score: 18, notes: '' },
        { id: 2, assessmentId: 1, studentEnrollmentId: 2, score: 16, notes: '' },
        { id: 3, assessmentId: 1, studentEnrollmentId: 3, score: 12, notes: '' },
        { id: 4, assessmentId: 1, studentEnrollmentId: 4, score: 20, notes: '' },
        { id: 5, assessmentId: 1, studentEnrollmentId: 5, score: 15, notes: '' },
        { id: 6, assessmentId: 1, studentEnrollmentId: 6, score: 19, notes: '' },
        { id: 7, assessmentId: 2, studentEnrollmentId: 1, score: 27, notes: '' },
        { id: 8, assessmentId: 2, studentEnrollmentId: 2, score: 25, notes: '' },
        { id: 9, assessmentId: 2, studentEnrollmentId: 4, score: 29, notes: '' },
        { id: 10, assessmentId: 2, studentEnrollmentId: 6, score: 24, notes: '' },
      ],
      timetable: [
        { id: 1, classId: 1, gradeSubjectId: 1, teacherId: 1, dayOfWeek: 'Monday', startTime: '08:00', endTime: '08:45', room: 'Room 101' },
        { id: 2, classId: 1, gradeSubjectId: 2, teacherId: 2, dayOfWeek: 'Monday', startTime: '09:00', endTime: '09:45', room: 'Room 101' },
        { id: 3, classId: 1, gradeSubjectId: 4, teacherId: 3, dayOfWeek: 'Tuesday', startTime: '08:00', endTime: '08:45', room: 'Lab 1' },
        { id: 4, classId: 1, gradeSubjectId: 1, teacherId: 1, dayOfWeek: 'Wednesday', startTime: '08:00', endTime: '08:45', room: 'Room 101' },
        { id: 5, classId: 1, gradeSubjectId: 2, teacherId: 2, dayOfWeek: 'Thursday', startTime: '09:00', endTime: '09:45', room: 'Room 101' },
        { id: 6, classId: 3, gradeSubjectId: 5, teacherId: 1, dayOfWeek: 'Monday', startTime: '10:00', endTime: '10:45', room: 'Room 201' },
        { id: 7, classId: 3, gradeSubjectId: 6, teacherId: 2, dayOfWeek: 'Tuesday', startTime: '10:00', endTime: '10:45', room: 'Room 201' },
        { id: 8, classId: 3, gradeSubjectId: 8, teacherId: 3, dayOfWeek: 'Wednesday', startTime: '10:00', endTime: '10:45', room: 'Lab 1' },
      ],
      announcements: [
        { id: 1, title: 'Welcome to 2025-2026', body: 'Welcome to the new academic year. Classes start on September 1st. Please check your timetable.', targetRole: 'All', createdAt: '2025-08-28' },
        { id: 2, title: 'Parent-Teacher Meeting', body: 'The first parent-teacher meeting is on Thursday at 4:00 PM in the main hall.', targetRole: 'Parent', createdAt: '2025-09-05' },
        { id: 3, title: 'Science Fair', body: 'Students of Grade 1 and 2 can register for the science fair before the end of this month.', targetRole: 'All', createdAt: '2025-09-08' },
      ],
    };
  }

  // ---------------------------------------------------------------- errors
  function ApiError(status, code, message) {
    const e = new Error(message);
    e.status = status; e.code = code;
    return e;
  }
  function bad(code, message, status) { throw ApiError(status || 400, code, message); }

  // ---------------------------------------------------------------- affairs flags & scoping helpers
  const DEFAULT_AFFAIRS_FLAGS = {
    CanCreateStudentAccount: true, CanCreateTeacherAccount: true, CanCreateParentAccount: true,
    CanCreateAffairsAccount: false, CanResetPassword: true, CanActivateDeactivate: true,
    CanAddGrades: false, CanEditStudents: false, CanDeleteStudents: false, CanDeleteAccounts: false,
  };
  function affairsFlagsFor(userId) { return Object.assign({}, DEFAULT_AFFAIRS_FLAGS, (store.affairsPermissions || {})[userId] || {}); }
  function genTempPassword() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    let s = '';
    for (let i = 0; i < 8; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s + '!';
  }
  function genToken() { return 'rst-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10); }
  // "Permitted basic info": phone number and address are hidden.
  function stripContact(rec) { const c = Object.assign({}, rec); c.phoneNumber = ''; c.address = ''; return c; }
  // Student ids the signed-in user is allowed to see (null = all).
  function myStudentIds(user) {
    if (user.role === 'Student') return [user.linkedId];
    if (user.role === 'Parent') return store.studentParents.filter((l) => l.parentId === user.linkedId).map((l) => l.studentId);
    if (user.role === 'Teacher') {
      const clsIds = [...new Set(store.assignments.filter((a) => a.teacherId === user.linkedId && a.isActive).map((a) => a.classId))];
      return store.enrollments.filter((e) => clsIds.includes(e.classId) && e.status === 'Active').map((e) => e.studentId);
    }
    return null;
  }
  function myClassIds(user) {
    if (user.role === 'Teacher') return [...new Set(store.assignments.filter((a) => a.teacherId === user.linkedId && a.isActive).map((a) => a.classId))];
    if (user.role === 'Student') { const e = store.enrollments.find((x) => x.studentId === user.linkedId && x.status === 'Active'); return e ? [e.classId] : []; }
    if (user.role === 'Parent') { const kids = myStudentIds(user); return [...new Set(store.enrollments.filter((x) => kids.includes(x.studentId) && x.status === 'Active').map((x) => x.classId))]; }
    return null;
  }
  function myEnrollmentIds(user) {
    if (user.role === 'Student') return store.enrollments.filter((e) => e.studentId === user.linkedId).map((e) => e.id);
    if (user.role === 'Parent') { const kids = myStudentIds(user); return store.enrollments.filter((e) => kids.includes(e.studentId)).map((e) => e.id); }
    if (user.role === 'Teacher') { const cls = myClassIds(user); return store.enrollments.filter((e) => cls.includes(e.classId)).map((e) => e.id); }
    return null;
  }
  // Role-scoped read: Student sees only their own record, Parent only linked
  // children, Teacher only students of assigned classes, Affairs only
  // permitted basic info (parents' phone/address hidden from Affairs and
  // from Students/Parents who are not linked).
  function scopeList(resource, items, user) {
    if (user.role === 'Admin') return items;
    if (resource === 'students') {
      if (user.role === 'Student' || user.role === 'Parent' || user.role === 'Teacher') { const ids = myStudentIds(user); return items.filter((s) => ids.includes(s.id)); }
      if (user.role === 'Affairs') return items.map((s) => stripContact(s));
    }
    if (resource === 'parents') {
      if (user.role === 'Affairs' || user.role === 'Teacher') return items.map((p) => stripContact(p));
      if (user.role === 'Student') { const pids = store.studentParents.filter((l) => l.studentId === user.linkedId).map((l) => l.parentId); return items.filter((p) => pids.includes(p.id)); }
      if (user.role === 'Parent') { const kids = myStudentIds(user); const pids = store.studentParents.filter((l) => kids.includes(l.studentId)).map((l) => l.parentId); return items.filter((p) => pids.includes(p.id)); }
    }
    if (resource === 'student-parents') {
      if (user.role === 'Student') return items.filter((l) => l.studentId === user.linkedId);
      if (user.role === 'Parent') return items.filter((l) => l.parentId === user.linkedId);
      if (user.role === 'Teacher') { const ids = myStudentIds(user); return items.filter((l) => ids.includes(l.studentId)); }
    }
    if (resource === 'teachers') {
      if (user.role === 'Student' || user.role === 'Parent') {
        const cls = myClassIds(user);
        const tids = new Set(store.assignments.filter((a) => cls.includes(a.classId) && a.isActive).map((a) => a.teacherId));
        return items.filter((t) => tids.has(t.id)).map((t) => stripContact(t));
      }
      if (user.role === 'Affairs') return items.map((t) => stripContact(t));
      if (user.role === 'Teacher') return items.map((t) => (t.id === user.linkedId ? t : stripContact(t)));
    }
    if (resource === 'enrollments') {
      if (user.role === 'Student') return items.filter((e) => e.studentId === user.linkedId);
      if (user.role === 'Parent') { const ids = myStudentIds(user); return items.filter((e) => ids.includes(e.studentId)); }
      if (user.role === 'Teacher') { const cls = myClassIds(user); return items.filter((e) => cls.includes(e.classId)); }
    }
    if (resource === 'assignments') {
      if (user.role === 'Affairs') bad('FORBIDDEN', 'Student Affairs cannot view teaching assignments.', 403);
      if (user.role === 'Teacher') return items.filter((a) => a.teacherId === user.linkedId);
      if (user.role === 'Student' || user.role === 'Parent') { const cls = myClassIds(user); return items.filter((a) => cls.includes(a.classId)); }
    }
    if (resource === 'attendance') {
      if (user.role === 'Affairs') bad('FORBIDDEN', 'Student Affairs cannot view attendance records.', 403);
      const eids = myEnrollmentIds(user);
      if (eids) return items.filter((a) => eids.includes(a.studentEnrollmentId));
    }
    if (resource === 'grades') {
      // Affairs may list grades only when the Admin granted CanAddGrades
      // (same rule as demo-api and the backend); otherwise 403.
      if (user.role === 'Affairs' && !affairsFlagsFor(user.id).CanAddGrades) bad('FORBIDDEN', 'Student Affairs cannot view grades.', 403);
      const eids = myEnrollmentIds(user);
      if (eids) return items.filter((g) => eids.includes(g.studentEnrollmentId));
    }
    if (resource === 'assessments') {
      if (user.role === 'Teacher' || user.role === 'Student' || user.role === 'Parent') { const cls = myClassIds(user); return items.filter((a) => cls.includes(a.classId)); }
    }
    if (resource === 'timetable') {
      if (user.role === 'Affairs') bad('FORBIDDEN', 'Student Affairs cannot view the timetable.', 403);
      if (user.role === 'Teacher') return items.filter((t) => t.teacherId === user.linkedId);
      if (user.role === 'Student' || user.role === 'Parent') { const cls = myClassIds(user); return items.filter((t) => cls.includes(t.classId)); }
    }
    return items;
  }

  // ---------------------------------------------------------------- store
  const KEY = 'sms_demo_v1';
  let store;
  try {
    const raw = localStorage.getItem(KEY);
    store = raw ? JSON.parse(raw) : buildSeed();
    if (!store || !store.students) store = buildSeed();
  } catch (e) { store = buildSeed(); }
  // Migrate older saved stores (from before the accounts work): every user
  // gets isActive + createdAt, and the flags/token maps always exist.
  if (!store.affairsPermissions) store.affairsPermissions = {};
  if (!store.passwordResets) store.passwordResets = {};
  store.users.forEach(function (u) {
    if (u.isActive === undefined) u.isActive = true;
    if (!u.createdAt) u.createdAt = '2025-08-20';
  });
  // Merge any seed account missing from a saved store (e.g. a store saved
  // before the Affairs account existed — that browser has no Affairs user at
  // all, so its login always 401s). Stored users and records are never
  // touched: missing seed accounts are simply appended, so this also heals
  // old browsers for any future seed account. Ids are re-based on collision
  // so user-created accounts keep their ids.
  (function mergeMissingSeedUsers() {
    if (!Array.isArray(store.users)) store.users = [];
    var have = {};
    store.users.forEach(function (u) { if (u && u.email) have[String(u.email).toLowerCase()] = true; });
    var added = false;
    (buildSeed().users || []).forEach(function (su) {
      if (!su || !su.email || have[String(su.email).toLowerCase()]) return;
      var copy = JSON.parse(JSON.stringify(su));
      if (store.users.some(function (u) { return u.id === copy.id; })) copy.id = nextId(store.users);
      store.users.push(copy);
      have[String(copy.email).toLowerCase()] = true;
      added = true;
    });
    if (added) save();
  })();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* storage full — ignore */ } }
  function nextId(list) { return list.reduce((m, x) => Math.max(m, x.id), 0) + 1; }
  function find(list, id) { return list.find((x) => x.id === Number(id)); }
  function getOr404(list, id, label) {
    const item = find(list, id);
    if (!item) bad('NOT_FOUND', label + ' not found.', 404);
    return item;
  }
  function minutes(t) { const p = String(t).split(':'); return Number(p[0]) * 60 + Number(p[1]); }
  function overlaps(aS, aE, bS, bE) { return minutes(aS) < minutes(bE) && minutes(bS) < minutes(aE); }

  function attendancePct(recs) {
    if (!recs.length) return null;
    const present = recs.filter((r) => r.status === 'Present' || r.status === 'Late').length;
    return Math.round((present / recs.length) * 100);
  }

  // ---------------------------------------------------------------- request router
  // request(method, path, body, user) -> Promise<data>  (same envelope contract as the API)
  async function request(method, path, body, user) {
    const seg = path.replace(/^\/+|\/+$/g, '').split('/');
    const q = {};
    // query string support: path may be "attendance?date=..."
    let clean = path;
    const qi = path.indexOf('?');
    if (qi >= 0) { clean = path.slice(0, qi); new URLSearchParams(path.slice(qi + 1)).forEach((v, k) => { q[k] = v; }); }
    const parts = clean.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
    const resource = parts[0];
    const id = parts[1] ? Number(parts[1]) : null;
    const sub = parts[2] || null;

    function needAuth() { if (!user) bad('UNAUTHORIZED', 'You must log in first.', 401); }
    function needRole() {
      needAuth();
      const roles = Array.prototype.slice.call(arguments);
      if (!roles.includes(user.role)) bad('FORBIDDEN', 'Your role (' + user.role + ') cannot do this. The backend enforces role permissions.', 403);
    }
    function list(list) {
      let items = list.slice();
      Object.keys(q).forEach((k) => { items = items.filter((x) => String(x[k]) === String(q[k])); });
      return items;
    }

    // --- auth
    if (resource === 'auth' && seg[1] === 'login' && method === 'POST') {
      const u = store.users.find((x) => x.email === String(body.email || '').toLowerCase() && x.password === body.password);
      if (!u) bad('INVALID_CREDENTIALS', 'Wrong email or password.', 401);
      if (u.isActive === false) bad('FORBIDDEN', 'This account is deactivated. Contact the Admin.', 403);
      return { token: 'demo-' + u.id + '-' + Date.now(), user: { id: u.id, email: u.email, role: u.role, fullName: u.fullName, linkedId: u.linkedId } };
    }
    // --- auth: user accounts (operator-only; there is NO public self-registration)
    if (resource === 'auth' && seg[1] === 'register' && method === 'POST') {
      needAuth();
      const b = body || {};
      if (!b.name || !b.email || !b.role) bad('VALIDATION', 'Name, email and role are required.');
      if (!['Student', 'Teacher', 'Parent', 'Affairs', 'Admin'].includes(b.role)) bad('VALIDATION', 'Unknown role: ' + b.role);
      if (user.role === 'Affairs') {
        if (b.role === 'Admin' || b.role === 'Affairs') bad('FORBIDDEN', 'Only the Admin can create Admin and Affairs accounts.', 403);
        const flag = { Student: 'CanCreateStudentAccount', Teacher: 'CanCreateTeacherAccount', Parent: 'CanCreateParentAccount' }[b.role];
        if (!affairsFlagsFor(user.id)[flag]) bad('FORBIDDEN', 'The Admin has not allowed you to create ' + b.role + ' accounts.', 403);
      } else needRole('Admin');
      if (store.users.some((x) => x.email.toLowerCase() === String(b.email).toLowerCase())) bad('VALIDATION', 'An account with this email already exists.');
      // Role-specific validation BEFORE anything is created.
      if (b.role === 'Student' && (!b.dob || !b.gender)) bad('VALIDATION', 'Date of birth and gender are required for a student account.');
      let enrollClass = null;
      if (b.role === 'Student' && b.classId) {
        enrollClass = getOr404(store.classes, b.classId, 'Class');
        const count = store.enrollments.filter((e) => e.classId === enrollClass.id && e.status === 'Active').length;
        if (count >= enrollClass.capacity) bad('BUSINESS_RULE', 'Class ' + enrollClass.name + ' is full (' + enrollClass.capacity + ' students).');
      }
      if (b.role === 'Parent' && (b.childIds || []).length) (b.childIds || []).forEach((cid) => getOr404(store.students, cid, 'Student'));
      const tempPassword = b.password ? null : genTempPassword();
      const nu = { id: nextId(store.users), email: String(b.email).toLowerCase(), password: b.password || tempPassword, role: b.role, fullName: b.name, linkedId: null, isActive: true, createdAt: new Date().toISOString().slice(0, 10), createdBy: user.id };
      store.users.push(nu);
      if (b.role === 'Student') {
        const s = { id: nextId(store.students), fullName: b.name, dateOfBirth: b.dob, gender: b.gender, address: '', phoneNumber: '', isActive: true };
        store.students.push(s); nu.linkedId = s.id;
        if (enrollClass) store.enrollments.push({ id: nextId(store.enrollments), studentId: s.id, classId: enrollClass.id, academicYearId: enrollClass.academicYearId, enrollmentDate: new Date().toISOString().slice(0, 10), status: 'Active' });
      } else if (b.role === 'Teacher') {
        const t = { id: nextId(store.teachers), fullName: b.name, address: '', phoneNumber: '', hireDate: new Date().toISOString().slice(0, 10), isActive: true, subjects: (b.subjects || []).map(Number) };
        store.teachers.push(t); nu.linkedId = t.id;
      } else if (b.role === 'Parent') {
        const p = { id: nextId(store.parents), fullName: b.name, phoneNumber: '', email: nu.email, address: '' };
        store.parents.push(p); nu.linkedId = p.id;
        (b.childIds || []).forEach((cid) => {
          if (!store.studentParents.some((x) => x.studentId === Number(cid) && x.parentId === p.id))
            store.studentParents.push({ id: nextId(store.studentParents), studentId: Number(cid), parentId: p.id, relationshipType: 'Guardian', isPrimaryContact: false, canReceiveNotifications: true });
        });
      }
      save();
      const out = { id: nu.id, name: nu.fullName, email: nu.email, role: nu.role };
      if (tempPassword) out.tempPassword = tempPassword;
      return out;
    }
    if (resource === 'auth' && seg[1] === 'users' && method === 'GET') {
      needRole('Admin', 'Affairs');
      return store.users.map((u) => ({ id: u.id, name: u.fullName, email: u.email, role: u.role, isActive: u.isActive !== false, createdAt: u.createdAt || null }));
    }
    if (resource === 'auth' && seg[1] === 'users' && (seg[3] === 'activate' || seg[3] === 'deactivate') && method === 'POST') {
      needAuth();
      if (user.role === 'Affairs') {
        if (!affairsFlagsFor(user.id).CanActivateDeactivate) bad('FORBIDDEN', 'The Admin has not allowed you to activate or deactivate accounts.', 403);
      } else needRole('Admin');
      const target = getOr404(store.users, seg[2], 'User');
      if (seg[3] === 'deactivate' && target.id === user.id) bad('BUSINESS_RULE', 'You cannot deactivate your own account.');
      target.isActive = seg[3] === 'activate';
      save();
      return { id: target.id, name: target.fullName, email: target.email, role: target.role, isActive: target.isActive };
    }
    if (resource === 'auth' && seg[1] === 'users' && seg[3] === 'reset-password' && method === 'POST') {
      needAuth();
      if (user.role === 'Affairs') {
        if (!affairsFlagsFor(user.id).CanResetPassword) bad('FORBIDDEN', 'The Admin has not allowed you to reset passwords.', 403);
      } else needRole('Admin');
      const target = getOr404(store.users, seg[2], 'User');
      const temp = genTempPassword();
      target.password = temp; save();
      return { tempPassword: temp };
    }
    if (resource === 'auth' && seg[1] === 'change-password' && method === 'POST') {
      needAuth();
      const me = getOr404(store.users, user.id, 'User');
      if (me.password !== body.currentPassword) bad('INVALID_CREDENTIALS', 'Your current password is wrong.', 401);
      if (!body.newPassword || String(body.newPassword).length < 6) bad('VALIDATION', 'The new password must be at least 6 characters.');
      me.password = body.newPassword; save();
      return { ok: true };
    }
    if (resource === 'auth' && seg[1] === 'forgot-password' && method === 'POST') {
      const target = store.users.find((x) => x.email === String(body.email || '').toLowerCase());
      if (!target) bad('NOT_FOUND', 'No account with this email.', 404);
      const token = genToken();
      store.passwordResets[token] = { userId: target.id, expiresAt: Date.now() + 60 * 60 * 1000 };
      save();
      return { resetToken: token };
    }
    if (resource === 'auth' && seg[1] === 'reset-password' && method === 'POST') {
      const rec = store.passwordResets[body.token];
      if (!rec || rec.expiresAt < Date.now()) bad('VALIDATION', 'This reset token is invalid or expired.', 400);
      if (!body.newPassword || String(body.newPassword).length < 6) bad('VALIDATION', 'The new password must be at least 6 characters.');
      const target = getOr404(store.users, rec.userId, 'User');
      target.password = body.newPassword;
      delete store.passwordResets[body.token];
      save();
      return { ok: true };
    }
    // --- admin: affairs permissions (PUT is Admin-only; an Affairs user may
    // GET their OWN flags so the app can show only what was granted — the
    // contract marks the endpoint Admin-only, but Affairs cannot fetch its
    // flags on login otherwise)
    if (resource === 'admin' && seg[1] === 'affairs-permissions' && seg[2]) {
      needAuth();
      const target = getOr404(store.users, seg[2], 'User');
      if (target.role !== 'Affairs') bad('VALIDATION', 'Permissions can only be set for Affairs accounts.');
      if (method === 'GET') {
        if (user.role === 'Affairs' && target.id === user.id) return affairsFlagsFor(target.id);
        needRole('Admin');
        return affairsFlagsFor(target.id);
      }
      if (method === 'PUT') {
        needRole('Admin');
        const flags = {};
        Object.keys(DEFAULT_AFFAIRS_FLAGS).forEach((k) => { flags[k] = body && body[k] !== undefined ? !!body[k] : DEFAULT_AFFAIRS_FLAGS[k]; });
        store.affairsPermissions[target.id] = flags;
        save();
        return flags;
      }
    }
    // --- dashboards
    if (resource === 'dashboards' && method === 'GET') {
      needAuth();
      const kind = seg[1];
      if (kind === 'admin') {
        needRole('Admin');
        const year = store.academicYears.find((y) => y.status === 'Active');
        return {
          totalStudents: store.students.filter((s) => s.isActive).length,
          totalTeachers: store.teachers.filter((t) => t.isActive).length,
          totalParents: store.parents.length,
          activeClasses: store.classes.filter((c) => c.isActive).length,
          currentAcademicYear: year ? year.name : null,
          attendanceRate: attendancePct(store.attendance),
          recentActivities: store.enrollments.slice(-5).reverse().map((e) => {
            const s = find(store.students, e.studentId), c = find(store.classes, e.classId);
            return { text: (s ? s.fullName : 'Student') + ' enrolled in ' + (c ? c.name : 'a class'), date: e.enrollmentDate };
          }),
        };
      }
      if (kind === 'teacher') {
        needRole('Teacher', 'Admin');
        const tid = user.linkedId;
        const classIds = [...new Set(store.assignments.filter((a) => a.teacherId === tid && a.isActive).map((a) => a.classId))];
        const classes = classIds.map((cid) => find(store.classes, cid)).filter(Boolean);
        const subjects = [...new Set(store.assignments.filter((a) => a.teacherId === tid && a.isActive).map((a) => { const gs = find(store.gradeSubjects, a.gradeSubjectId); return gs ? find(store.subjects, gs.subjectId) : null; }).filter(Boolean))];
        const todayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date().getDay()];
        const today = new Date().toISOString().slice(0, 10);
        return {
          myClasses: classes,
          mySubjects: subjects,
          todaysSchedule: store.timetable.filter((t) => t.teacherId === tid && t.dayOfWeek === todayName),
          attendanceTasks: classes.map((c) => {
            const enrIds = store.enrollments.filter((e) => e.classId === c.id && e.status === 'Active').map((e) => e.id);
            return { classId: c.id, className: c.name, date: today, recorded: store.attendance.some((a) => enrIds.includes(a.studentEnrollmentId) && a.date === today) };
          }),
        };
      }
      if (kind === 'student') {
        needRole('Student', 'Admin');
        const sid = user.linkedId;
        const student = find(store.students, sid);
        const enr = store.enrollments.find((e) => e.studentId === sid && e.status === 'Active');
        const cls = enr ? find(store.classes, enr.classId) : null;
        const mySubjects = cls ? store.gradeSubjects.filter((gs) => gs.gradeLevelId === cls.gradeLevelId && gs.academicYearId === cls.academicYearId).map((gs) => find(store.subjects, gs.subjectId)).filter(Boolean) : [];
        const myAttendance = enr ? store.attendance.filter((a) => a.studentEnrollmentId === enr.id) : [];
        const myGrades = enr ? store.grades.filter((g) => g.studentEnrollmentId === enr.id).map((g) => Object.assign({}, g, { assessment: find(store.assessments, g.assessmentId) })) : [];
        return { student, myClass: cls, mySubjects, attendanceRate: attendancePct(myAttendance), myGrades, myTimetable: cls ? store.timetable.filter((t) => t.classId === cls.id) : [] };
      }
      if (kind === 'parent') {
        needRole('Parent', 'Admin');
        const children = store.studentParents.filter((l) => l.parentId === user.linkedId).map((l) => {
          const s = find(store.students, l.studentId);
          const enr = store.enrollments.find((e) => e.studentId === l.studentId && e.status === 'Active');
          const cls = enr ? find(store.classes, enr.classId) : null;
          const att = enr ? store.attendance.filter((a) => a.studentEnrollmentId === enr.id) : [];
          const grades = enr ? store.grades.filter((g) => g.studentEnrollmentId === enr.id).map((g) => Object.assign({}, g, { assessment: find(store.assessments, g.assessmentId) })) : [];
          return { student: s, relationshipType: l.relationshipType, myClass: cls, attendanceRate: attendancePct(att), grades, timetable: cls ? store.timetable.filter((t) => t.classId === cls.id) : [] };
        });
        return { children };
      }
      if (kind === 'affairs') {
        needRole('Affairs', 'Admin');
        const totalStudents = store.students.filter((s) => s.isActive).length;
        const activeEnrollments = store.enrollments.filter((e) => e.status === 'Active').length;
        const enrolledIds = new Set(store.enrollments.filter((e) => e.status === 'Active').map((e) => e.studentId));
        const unenrolledStudents = store.students.filter((s) => s.isActive && !enrolledIds.has(s.id)).length;
        return {
          totalStudents,
          activeEnrollments,
          unenrolledStudents,
          recentAccountCreations: store.users.filter((u) => u.createdBy).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).slice(0, 5).map((u) => ({ id: u.id, name: u.fullName, email: u.email, role: u.role, createdAt: u.createdAt })),
          recentEnrollments: store.enrollments.slice(-5).reverse().map((e) => {
            const s = find(store.students, e.studentId), c = find(store.classes, e.classId);
            return { text: (s ? s.fullName : 'Student') + ' enrolled in ' + (c ? c.name : 'a class'), date: e.enrollmentDate };
          }),
        };
      }
    }

    // --- reports
    if (resource === 'reports' && method === 'GET') {
      needAuth();
      if (seg[1] === 'attendance') {
        return store.classes.map((c) => {
          const enrIds = store.enrollments.filter((e) => e.classId === c.id).map((e) => e.id);
          const recs = store.attendance.filter((a) => enrIds.includes(a.studentEnrollmentId));
          return { classId: c.id, className: c.name, totalRecords: recs.length, present: recs.filter((r) => r.status === 'Present').length, absent: recs.filter((r) => r.status === 'Absent').length, late: recs.filter((r) => r.status === 'Late').length, excused: recs.filter((r) => r.status === 'Excused').length, attendanceRate: attendancePct(recs) };
        });
      }
      if (seg[1] === 'grades') {
        return store.subjects.map((s) => {
          const gsIds = store.gradeSubjects.filter((gs) => gs.subjectId === s.id).map((gs) => gs.id);
          const asIds = store.assessments.filter((a) => gsIds.includes(a.gradeSubjectId)).map((a) => a.id);
          const gs = store.grades.filter((g) => asIds.includes(g.assessmentId));
          const avg = gs.length ? Math.round((gs.reduce((sum, g) => sum + g.score, 0) / gs.length) * 10) / 10 : null;
          const max = asIds.length ? Math.max.apply(null, store.assessments.filter((a) => asIds.includes(a.id)).map((a) => a.maxScore)) : null;
          return { subjectId: s.id, subjectName: s.name, gradesCount: gs.length, averageScore: avg, maxScore: max };
        });
      }
    }

    // --- generic resources
    const COLLECTIONS = {
      'academic-years': 'academicYears', stages: 'stages', 'grade-levels': 'gradeLevels',
      subjects: 'subjects', 'grade-subjects': 'gradeSubjects', students: 'students',
      parents: 'parents', 'student-parents': 'studentParents', teachers: 'teachers',
      classes: 'classes', enrollments: 'enrollments', assignments: 'assignments',
      attendance: 'attendance', assessments: 'assessments', grades: 'grades',
      timetable: 'timetable', announcements: 'announcements',
    };
    if (COLLECTIONS[resource]) {
      const key = COLLECTIONS[resource];
      const listRef = store[key];
      needAuth();

      // transfer sub-action
      if (resource === 'enrollments' && sub === 'transfer' && method === 'POST') {
        needRole('Admin');
        const e = getOr404(listRef, id, 'Enrollment');
        const cls = getOr404(store.classes, body.classId, 'Class');
        if (cls.academicYearId !== e.academicYearId) bad('BUSINESS_RULE', 'The new class belongs to a different academic year.');
        const count = store.enrollments.filter((x) => x.classId === cls.id && x.status === 'Active').length;
        if (count >= cls.capacity) bad('BUSINESS_RULE', 'Class ' + cls.name + ' is full (' + cls.capacity + ' students).');
        e.status = 'Transferred';
        const ne = { id: nextId(store.enrollments), studentId: e.studentId, classId: cls.id, academicYearId: e.academicYearId, enrollmentDate: new Date().toISOString().slice(0, 10), status: 'Active' };
        store.enrollments.push(ne); save();
        return ne;
      }

      // write permissions mirror the backend: only Admin creates/updates most
      // records; Affairs may add and update students and enroll them; only
      // Admin and Teacher record attendance and grades.
      if (method === 'POST' || method === 'PUT') {
        if (resource === 'students' || resource === 'enrollments') needRole('Admin', 'Affairs');
        else if (resource === 'attendance' || resource === 'assessments') needRole('Admin', 'Teacher');
        else if (resource === 'grades') {
          // Affairs may add grades only when the Admin granted CanAddGrades.
          if (user.role === 'Affairs') {
            if (!affairsFlagsFor(user.id).CanAddGrades) bad('FORBIDDEN', 'The Admin has not allowed you to add grades.', 403);
          } else needRole('Admin', 'Teacher');
        }
        else needRole('Admin');
        if (resource === 'students' && method === 'PUT' && user.role === 'Affairs' && !affairsFlagsFor(user.id).CanEditStudents) bad('FORBIDDEN', 'The Admin has not allowed you to edit student records.', 403);
      }

      if (method === 'GET') {
        if (resource === 'announcements') return store.announcements.filter((a) => a.targetRole === 'All' || a.targetRole === user.role);
        if (id) {
          const item = getOr404(listRef, id, resource);
          const scoped = scopeList(resource, [item], user);
          if (!scoped.length) bad('FORBIDDEN', 'You are not allowed to see this record.', 403);
          return scoped[0];
        }
        return scopeList(resource, list(listRef), user);
      }
      if (method === 'POST') return createResource(resource, body, user);
      if (method === 'PUT' && id) return updateResource(resource, id, body, user);
      if (method === 'DELETE' && id) {
        if (resource === 'students' && user.role === 'Affairs') {
          if (!affairsFlagsFor(user.id).CanDeleteStudents) bad('FORBIDDEN', 'The Admin has not allowed you to delete student records.', 403);
        } else needRole('Admin');
        const item = getOr404(listRef, id, resource);
        if (resource === 'students' && store.enrollments.some((e) => e.studentId === item.id)) bad('BUSINESS_RULE', 'This student has enrollments. Deactivate the student instead of deleting.');
        if (resource === 'teachers' && store.assignments.some((a) => a.teacherId === item.id && a.isActive)) bad('BUSINESS_RULE', 'This teacher has active assignments. Deactivate the teacher instead of deleting.');
        if (resource === 'classes' && store.enrollments.some((e) => e.classId === item.id)) bad('BUSINESS_RULE', 'This class has enrollments and cannot be deleted.');
        if (resource === 'academic-years' && (store.classes.some((c) => c.academicYearId === item.id) || store.enrollments.some((e) => e.academicYearId === item.id))) bad('BUSINESS_RULE', 'This year is linked to classes or students and cannot be deleted.');
        listRef.splice(listRef.indexOf(item), 1); save();
        return { deleted: true, id: item.id };
      }
    }
    bad('NOT_FOUND', 'Route not found: ' + method + ' ' + path, 404);
  }

  function createResource(resource, b, user) {
    b = b || {};
    if (resource === 'academic-years') {
      if (!b.name || !b.startDate || !b.endDate) bad('VALIDATION', 'Name, start date and end date are required.');
      if (b.endDate <= b.startDate) bad('VALIDATION', 'End date must be after start date.');
      if (store.academicYears.some((y) => y.name.toLowerCase() === String(b.name).toLowerCase())) bad('VALIDATION', 'An academic year with this name already exists.');
      const status = b.status || 'Planned';
      if (status === 'Active') store.academicYears.forEach((y) => { if (y.status === 'Active') y.status = 'Completed'; });
      const y = { id: nextId(store.academicYears), name: b.name, startDate: b.startDate, endDate: b.endDate, status };
      store.academicYears.push(y); save(); return y;
    }
    if (resource === 'stages') {
      if (!b.name) bad('VALIDATION', 'Stage name is required.');
      const s = { id: nextId(store.stages), name: b.name, isActive: b.isActive !== false };
      store.stages.push(s); save(); return s;
    }
    if (resource === 'grade-levels') {
      if (!b.name || !b.stageId) bad('VALIDATION', 'Grade name and stage are required.');
      const g = { id: nextId(store.gradeLevels), name: b.name, stageId: Number(b.stageId), isActive: b.isActive !== false };
      store.gradeLevels.push(g); save(); return g;
    }
    if (resource === 'subjects') {
      if (!b.name) bad('VALIDATION', 'Subject name is required.');
      if (store.subjects.some((s) => s.name.toLowerCase() === String(b.name).toLowerCase())) bad('VALIDATION', 'A subject with this name already exists.');
      const s = { id: nextId(store.subjects), name: b.name, isActive: b.isActive !== false };
      store.subjects.push(s); save(); return s;
    }
    if (resource === 'grade-subjects') {
      getOr404(store.subjects, b.subjectId, 'Subject'); getOr404(store.gradeLevels, b.gradeLevelId, 'Grade level'); getOr404(store.academicYears, b.academicYearId, 'Academic year');
      if (store.gradeSubjects.some((x) => x.subjectId === Number(b.subjectId) && x.gradeLevelId === Number(b.gradeLevelId) && x.academicYearId === Number(b.academicYearId))) bad('VALIDATION', 'This subject is already assigned to this grade in this year.');
      const gs = { id: nextId(store.gradeSubjects), subjectId: Number(b.subjectId), gradeLevelId: Number(b.gradeLevelId), academicYearId: Number(b.academicYearId) };
      store.gradeSubjects.push(gs); save(); return gs;
    }
    if (resource === 'students') {
      if (!b.fullName || !b.dateOfBirth || !b.gender) bad('VALIDATION', 'Full name, date of birth and gender are required.');
      const s = { id: nextId(store.students), fullName: b.fullName, dateOfBirth: b.dateOfBirth, gender: b.gender, address: b.address || '', phoneNumber: b.phoneNumber || '', isActive: b.isActive !== false };
      store.students.push(s); save(); return s;
    }
    if (resource === 'parents') {
      if (!b.fullName || !b.phoneNumber) bad('VALIDATION', 'Full name and phone number are required.');
      const p = { id: nextId(store.parents), fullName: b.fullName, phoneNumber: b.phoneNumber, email: b.email || '', address: b.address || '' };
      store.parents.push(p); save(); return p;
    }
    if (resource === 'student-parents') {
      getOr404(store.students, b.studentId, 'Student'); getOr404(store.parents, b.parentId, 'Parent');
      if (store.studentParents.some((x) => x.studentId === Number(b.studentId) && x.parentId === Number(b.parentId))) bad('VALIDATION', 'This parent is already linked to this student.');
      const l = { id: nextId(store.studentParents), studentId: Number(b.studentId), parentId: Number(b.parentId), relationshipType: b.relationshipType || 'Parent', isPrimaryContact: !!b.isPrimaryContact, canReceiveNotifications: b.canReceiveNotifications !== false };
      store.studentParents.push(l); save(); return l;
    }
    if (resource === 'teachers') {
      if (!b.fullName || !b.phoneNumber) bad('VALIDATION', 'Full name and phone number are required.');
      if (store.teachers.some((t) => t.phoneNumber === b.phoneNumber)) bad('VALIDATION', 'This phone number is already used by another teacher.');
      const t = { id: nextId(store.teachers), fullName: b.fullName, address: b.address || '', phoneNumber: b.phoneNumber, hireDate: b.hireDate || new Date().toISOString().slice(0, 10), isActive: b.isActive !== false };
      store.teachers.push(t); save(); return t;
    }
    if (resource === 'classes') {
      if (!b.name || !b.capacity || !b.academicYearId || !b.gradeLevelId) bad('VALIDATION', 'Name, capacity, academic year and grade level are required.');
      if (Number(b.capacity) <= 0) bad('VALIDATION', 'Capacity must be greater than zero.');
      const year = getOr404(store.academicYears, b.academicYearId, 'Academic year');
      if (year.status === 'Cancelled' || year.status === 'Completed') bad('BUSINESS_RULE', 'You cannot create a class in a ' + year.status.toLowerCase() + ' academic year.');
      if (store.classes.some((c) => c.academicYearId === Number(b.academicYearId) && c.gradeLevelId === Number(b.gradeLevelId) && c.name.toLowerCase() === String(b.name).toLowerCase())) bad('VALIDATION', 'A class with this name already exists in this grade and year.');
      const c = { id: nextId(store.classes), name: b.name, capacity: Number(b.capacity), academicYearId: Number(b.academicYearId), gradeLevelId: Number(b.gradeLevelId), isActive: b.isActive !== false };
      store.classes.push(c); save(); return c;
    }
    if (resource === 'enrollments') {
      const student = getOr404(store.students, b.studentId, 'Student');
      const cls = getOr404(store.classes, b.classId, 'Class');
      const year = getOr404(store.academicYears, b.academicYearId || cls.academicYearId, 'Academic year');
      if (!student.isActive) bad('BUSINESS_RULE', 'This student is inactive.');
      if (year.status === 'Cancelled') bad('BUSINESS_RULE', 'You cannot enroll students in a cancelled academic year.');
      if (cls.academicYearId !== year.id) bad('BUSINESS_RULE', 'The class belongs to a different academic year than the enrollment year.');
      if (store.enrollments.some((e) => e.studentId === student.id && e.academicYearId === year.id && e.status === 'Active')) bad('BUSINESS_RULE', 'This student already has an active enrollment in this academic year.');
      const count = store.enrollments.filter((e) => e.classId === cls.id && e.status === 'Active').length;
      if (count >= cls.capacity) bad('BUSINESS_RULE', 'Class ' + cls.name + ' is full (' + cls.capacity + ' students).');
      const e = { id: nextId(store.enrollments), studentId: student.id, classId: cls.id, academicYearId: year.id, enrollmentDate: b.enrollmentDate || new Date().toISOString().slice(0, 10), status: 'Active' };
      store.enrollments.push(e); save(); return e;
    }
    if (resource === 'assignments') {
      getOr404(store.teachers, b.teacherId, 'Teacher');
      const cls = getOr404(store.classes, b.classId, 'Class');
      const gs = getOr404(store.gradeSubjects, b.gradeSubjectId, 'Grade subject');
      if (gs.gradeLevelId !== cls.gradeLevelId || gs.academicYearId !== cls.academicYearId) bad('BUSINESS_RULE', 'This subject is not assigned to the grade and year of this class.');
      if (store.assignments.some((a) => a.teacherId === Number(b.teacherId) && a.classId === Number(b.classId) && a.gradeSubjectId === Number(b.gradeSubjectId) && a.isActive)) bad('BUSINESS_RULE', 'This teacher already has an active assignment for this class and subject.');
      const a = { id: nextId(store.assignments), teacherId: Number(b.teacherId), classId: Number(b.classId), gradeSubjectId: Number(b.gradeSubjectId), assignedDate: b.assignedDate || new Date().toISOString().slice(0, 10), endDate: b.endDate || null, isActive: true };
      store.assignments.push(a); save(); return a;
    }
    if (resource === 'attendance') {
      const enr = getOr404(store.enrollments, b.studentEnrollmentId, 'Enrollment');
      if (enr.status !== 'Active') bad('BUSINESS_RULE', 'This enrollment is not active.');
      if (user.role === 'Teacher' && !store.assignments.some((a) => a.teacherId === user.linkedId && a.classId === enr.classId && a.isActive)) bad('FORBIDDEN', 'You can only record attendance for classes assigned to you.', 403);
      if (!b.date) bad('VALIDATION', 'Date is required.');
      if (!['Present', 'Absent', 'Late', 'Excused'].includes(b.status)) bad('VALIDATION', 'Status must be Present, Absent, Late or Excused.');
      if (store.attendance.some((a) => a.studentEnrollmentId === enr.id && a.date === b.date)) bad('BUSINESS_RULE', 'Attendance for this student on ' + b.date + ' was already recorded.');
      const a = { id: nextId(store.attendance), studentEnrollmentId: enr.id, date: b.date, status: b.status, notes: b.notes || '', recordedByTeacherId: user.role === 'Teacher' ? user.linkedId : (b.recordedByTeacherId || null) };
      store.attendance.push(a); save(); return a;
    }
    if (resource === 'assessments') {
      if (!b.name || !b.gradeSubjectId || !b.classId || !b.assessmentDate || b.maxScore === undefined) bad('VALIDATION', 'Name, subject, class, date and max score are required.');
      if (Number(b.maxScore) <= 0) bad('VALIDATION', 'Max score must be greater than zero.');
      const cls = getOr404(store.classes, b.classId, 'Class');
      const gs = getOr404(store.gradeSubjects, b.gradeSubjectId, 'Grade subject');
      if (gs.gradeLevelId !== cls.gradeLevelId || gs.academicYearId !== cls.academicYearId) bad('BUSINESS_RULE', 'This subject is not assigned to the grade and year of this class.');
      if (user.role === 'Teacher' && !store.assignments.some((a) => a.teacherId === user.linkedId && a.classId === cls.id && a.gradeSubjectId === gs.id && a.isActive)) bad('FORBIDDEN', 'You can only create assessments for subjects and classes assigned to you.', 403);
      const a = { id: nextId(store.assessments), name: b.name, gradeSubjectId: Number(b.gradeSubjectId), classId: Number(b.classId), assessmentDate: b.assessmentDate, maxScore: Number(b.maxScore) };
      store.assessments.push(a); save(); return a;
    }
    if (resource === 'grades') {
      const as = getOr404(store.assessments, b.assessmentId, 'Assessment');
      const enr = getOr404(store.enrollments, b.studentEnrollmentId, 'Enrollment');
      if (enr.classId !== as.classId) bad('BUSINESS_RULE', 'This student is not enrolled in the class of this assessment.');
      if (user.role === 'Teacher' && !store.assignments.some((a) => a.teacherId === user.linkedId && a.classId === as.classId && a.gradeSubjectId === as.gradeSubjectId && a.isActive)) bad('FORBIDDEN', 'You can only enter grades for subjects and classes assigned to you.', 403);
      if (b.score === undefined || b.score === null || Number(b.score) < 0) bad('VALIDATION', 'Score cannot be negative.');
      if (Number(b.score) > as.maxScore) bad('VALIDATION', 'Score (' + b.score + ') cannot be greater than the max score (' + as.maxScore + ').');
      const existing = store.grades.find((g) => g.assessmentId === as.id && g.studentEnrollmentId === enr.id);
      if (existing) { existing.score = Number(b.score); if (b.notes !== undefined) existing.notes = b.notes; save(); return existing; }
      const g = { id: nextId(store.grades), assessmentId: as.id, studentEnrollmentId: enr.id, score: Number(b.score), notes: b.notes || '' };
      store.grades.push(g); save(); return g;
    }
    if (resource === 'timetable') {
      if (!b.classId || !b.gradeSubjectId || !b.teacherId || !b.dayOfWeek || !b.startTime || !b.endTime) bad('VALIDATION', 'Class, subject, teacher, day, start and end time are required.');
      if (minutes(b.endTime) <= minutes(b.startTime)) bad('VALIDATION', 'End time must be after start time.');
      const cls = getOr404(store.classes, b.classId, 'Class');
      getOr404(store.gradeSubjects, b.gradeSubjectId, 'Grade subject');
      getOr404(store.teachers, b.teacherId, 'Teacher');
      if (!store.assignments.some((a) => a.teacherId === Number(b.teacherId) && a.classId === Number(b.classId) && a.gradeSubjectId === Number(b.gradeSubjectId) && a.isActive)) bad('BUSINESS_RULE', 'This lesson must be linked to a valid teaching assignment (teacher + class + subject).');
      const sameDay = store.timetable.filter((t) => t.dayOfWeek === b.dayOfWeek);
      if (sameDay.some((t) => t.teacherId === Number(b.teacherId) && overlaps(t.startTime, t.endTime, b.startTime, b.endTime))) bad('BUSINESS_RULE', 'This teacher already has a lesson at this time on ' + b.dayOfWeek + '.');
      if (sameDay.some((t) => t.classId === Number(b.classId) && overlaps(t.startTime, t.endTime, b.startTime, b.endTime))) bad('BUSINESS_RULE', 'Class ' + cls.name + ' already has a lesson at this time on ' + b.dayOfWeek + '.');
      const t = { id: nextId(store.timetable), classId: Number(b.classId), gradeSubjectId: Number(b.gradeSubjectId), teacherId: Number(b.teacherId), dayOfWeek: b.dayOfWeek, startTime: b.startTime, endTime: b.endTime, room: b.room || '' };
      store.timetable.push(t); save(); return t;
    }
    if (resource === 'announcements') {
      if (!b.title || !b.body) bad('VALIDATION', 'Title and body are required.');
      const a = { id: nextId(store.announcements), title: b.title, body: b.body, targetRole: b.targetRole || 'All', createdAt: new Date().toISOString().slice(0, 10) };
      store.announcements.push(a); save(); return a;
    }
    bad('NOT_FOUND', 'Cannot create ' + resource, 404);
  }

  function updateResource(resource, id, b, user) {
    const COLLECTIONS = {
      'academic-years': 'academicYears', stages: 'stages', 'grade-levels': 'gradeLevels',
      subjects: 'subjects', students: 'students', parents: 'parents', teachers: 'teachers',
      classes: 'classes', assignments: 'assignments', attendance: 'attendance',
      timetable: 'timetable', announcements: 'announcements',
    };
    const key = COLLECTIONS[resource];
    if (!key) bad('NOT_FOUND', 'Cannot update ' + resource, 404);
    const item = getOr404(store[key], id, resource);
    if (resource === 'academic-years') {
      if (b.name && store.academicYears.some((x) => x.id !== item.id && x.name.toLowerCase() === String(b.name).toLowerCase())) bad('VALIDATION', 'An academic year with this name already exists.');
      const start = b.startDate || item.startDate, end = b.endDate || item.endDate;
      if (end <= start) bad('VALIDATION', 'End date must be after start date.');
      const linked = store.classes.some((c) => c.academicYearId === item.id) || store.enrollments.some((e) => e.academicYearId === item.id);
      if (linked && (b.startDate || b.endDate)) bad('BUSINESS_RULE', 'This year is linked to classes or students, so its dates cannot be changed.');
      if (b.status === 'Active' && item.status !== 'Active') store.academicYears.forEach((x) => { if (x.id !== item.id && x.status === 'Active') x.status = 'Completed'; });
      Object.assign(item, { name: b.name ?? item.name, startDate: start, endDate: end, status: b.status ?? item.status });
    } else if (resource === 'teachers') {
      if (b.phoneNumber && store.teachers.some((x) => x.id !== item.id && x.phoneNumber === b.phoneNumber)) bad('VALIDATION', 'This phone number is already used by another teacher.');
      Object.assign(item, { fullName: b.fullName ?? item.fullName, address: b.address ?? item.address, phoneNumber: b.phoneNumber ?? item.phoneNumber, hireDate: b.hireDate ?? item.hireDate, isActive: b.isActive !== undefined ? !!b.isActive : item.isActive });
    } else if (resource === 'classes') {
      if (b.capacity !== undefined && Number(b.capacity) <= 0) bad('VALIDATION', 'Capacity must be greater than zero.');
      const enrolled = store.enrollments.filter((e) => e.classId === item.id && e.status === 'Active').length;
      if (b.capacity !== undefined && Number(b.capacity) < enrolled) bad('BUSINESS_RULE', 'Capacity cannot be smaller than the ' + enrolled + ' students already enrolled.');
      Object.assign(item, { name: b.name ?? item.name, capacity: b.capacity !== undefined ? Number(b.capacity) : item.capacity, academicYearId: b.academicYearId !== undefined ? Number(b.academicYearId) : item.academicYearId, gradeLevelId: b.gradeLevelId !== undefined ? Number(b.gradeLevelId) : item.gradeLevelId, isActive: b.isActive !== undefined ? !!b.isActive : item.isActive });
    } else if (resource === 'assignments') {
      if (b.isActive === false && item.isActive) { item.isActive = false; item.endDate = new Date().toISOString().slice(0, 10); }
      else if (b.isActive === true) item.isActive = true;
      if (b.endDate !== undefined) item.endDate = b.endDate;
    } else if (resource === 'attendance') {
      if (b.status && !['Present', 'Absent', 'Late', 'Excused'].includes(b.status)) bad('VALIDATION', 'Status must be Present, Absent, Late or Excused.');
      if (b.status) item.status = b.status;
      if (b.notes !== undefined) item.notes = b.notes;
    } else if (resource === 'timetable') {
      const merged = Object.assign({}, item, b);
      const others = store.timetable.filter((x) => x.id !== item.id && x.dayOfWeek === merged.dayOfWeek);
      if (others.some((x) => x.teacherId === Number(merged.teacherId) && overlaps(x.startTime, x.endTime, merged.startTime, merged.endTime))) bad('BUSINESS_RULE', 'This teacher already has a lesson at this time on ' + merged.dayOfWeek + '.');
      if (others.some((x) => x.classId === Number(merged.classId) && overlaps(x.startTime, x.endTime, merged.startTime, merged.endTime))) bad('BUSINESS_RULE', 'This class already has a lesson at this time on ' + merged.dayOfWeek + '.');
      Object.assign(item, merged);
    } else {
      Object.keys(b).forEach((k) => { if (k !== 'id') item[k] = b[k]; });
    }
    save();
    return item;
  }

  global.DemoStore = {
    request,
    reset: function () { store = buildSeed(); save(); },
    demoAccounts: [
      { role: 'Admin', email: 'admin@school.local', password: 'Admin123!' },
      { role: 'Affairs', email: 'affairs@school.local', password: 'Affairs123!' },
      { role: 'Teacher', email: 'ahmed@school.local', password: 'Teacher123!' },
      { role: 'Student', email: 'student1@school.local', password: 'Student123!' },
      { role: 'Parent', email: 'parent1@school.local', password: 'Parent123!' },
    ],
  };
})(window);
