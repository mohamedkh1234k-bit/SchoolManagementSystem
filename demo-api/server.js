// School Management System — Demo API (Node.js, zero dependencies).
// Implements the SAME REST contract as the planned ASP.NET Core 10 backend:
//   POST /api/auth/login, CRUD for every entity, GET /api/dashboards/*, /api/reports/*
// In-memory store persisted to data.json. Business rules enforced server-side.
// Run: node server.js   (PORT env var, default 5000)
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT ? Number(process.env.PORT) : 5000;
const DATA_FILE = path.join(__dirname, 'data.json');

// ---------------------------------------------------------------- seed data
function mondayOfThisWeek() {
  const d = new Date();
  const day = d.getDay(); // 0 Sun .. 6 Sat
  const diff = (day + 6) % 7; // days since Monday
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - diff);
  return m;
}
function iso(d) { return d.toISOString().slice(0, 10); }
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }

// ---------------------------------------------------------------- affairs permissions
// Per-Affairs-user permission flags (camelCase JSON). Seeded for affairs@school.local.
// Admin configures them via GET/PUT /api/admin/affairs-permissions/{userId}.
const DEFAULT_AFFAIRS_PERMISSIONS = {
  CanCreateStudentAccount: true,
  CanCreateTeacherAccount: true,
  CanCreateParentAccount: true,
  CanCreateAffairsAccount: false,
  CanResetPassword: true,
  CanActivateDeactivate: true,
  CanAddGrades: false,
  CanEditStudents: false,
  CanDeleteStudents: false,
  CanDeleteAccounts: false,
};
function getAffairsPermissions(userId) {
  const stored = (store.affairsPermissions || {})[String(userId)];
  return stored ? { ...DEFAULT_AFFAIRS_PERMISSIONS, ...stored } : { ...DEFAULT_AFFAIRS_PERMISSIONS };
}
function requireAffairsFlag(user, flag) {
  // Admins are never limited by Affairs flags; only Affairs callers are checked.
  if (user.role === 'Affairs' && !getAffairsPermissions(user.id)[flag]) {
    bad('FORBIDDEN', 'Your Student Affairs permissions do not allow this action. Ask an Admin to grant it.', 403);
  }
}
function genTempPassword() {
  return 'Temp' + crypto.randomInt(100000, 999999) + '!';
}

function seed() {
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
  const enrollments = [
    { id: 1, studentId: 1, classId: 1, academicYearId: 1, enrollmentDate: '2025-09-01', status: 'Active' },
    { id: 2, studentId: 2, classId: 1, academicYearId: 1, enrollmentDate: '2025-09-01', status: 'Active' },
    { id: 3, studentId: 3, classId: 1, academicYearId: 1, enrollmentDate: '2025-09-01', status: 'Active' },
    { id: 4, studentId: 4, classId: 1, academicYearId: 1, enrollmentDate: '2025-09-01', status: 'Active' },
    { id: 5, studentId: 5, classId: 1, academicYearId: 1, enrollmentDate: '2025-09-01', status: 'Active' },
    { id: 6, studentId: 6, classId: 1, academicYearId: 1, enrollmentDate: '2025-09-01', status: 'Active' },
    { id: 7, studentId: 7, classId: 2, academicYearId: 1, enrollmentDate: '2025-09-01', status: 'Active' },
    { id: 8, studentId: 8, classId: 2, academicYearId: 1, enrollmentDate: '2025-09-01', status: 'Active' },
    { id: 9, studentId: 9, classId: 2, academicYearId: 1, enrollmentDate: '2025-09-01', status: 'Active' },
    { id: 10, studentId: 10, classId: 3, academicYearId: 1, enrollmentDate: '2025-09-01', status: 'Active' },
    { id: 11, studentId: 11, classId: 3, academicYearId: 1, enrollmentDate: '2025-09-01', status: 'Active' },
    { id: 12, studentId: 12, classId: 3, academicYearId: 1, enrollmentDate: '2025-09-01', status: 'Active' },
  ];
  // Attendance Mon..Thu this week: mostly Present, a few Absent/Late.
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
  // Fees & payments: Grade 1 tuition 12000 EGP, Grade 2 tuition 13000 EGP.
  // Due dates relative to today so the seed always mixes
  // Paid / Partial / Unpaid / Overdue (same plan as frontend/demo-data.js).
  const feePlan = [
    [12000, 30], [6000, 15], [0, 45], [4000, -10], [0, -20], [12000, -5],
    [3000, 20], [0, 60], [9000, -3], [13000, 30], [6500, 10], [0, -15],
  ];
  const fees = [];
  const payments = [];
  let payId = 1;
  enrollments.forEach((e, i) => {
    const amount = e.classId === 3 ? 13000 : 12000;
    const plan = feePlan[i];
    fees.push({
      id: i + 1, studentId: e.studentId, academicYearId: 1,
      title: 'Tuition 2025-2026', amount,
      dueDate: iso(addDays(new Date(), plan[1])), notes: '', isActive: true,
    });
    if (plan[0] > 0) {
      const first = plan[0] >= 6000 ? Math.round(plan[0] / 2) : plan[0];
      payments.push({ id: payId++, feeId: i + 1, amount: first, paymentDate: iso(addDays(new Date(), -40)), method: 'Cash', reference: 'RCPT-' + (1000 + payId), notes: 'First instalment' });
      if (plan[0] - first > 0) payments.push({ id: payId++, feeId: i + 1, amount: plan[0] - first, paymentDate: iso(addDays(new Date(), -12)), method: i % 2 ? 'Card' : 'Transfer', reference: 'RCPT-' + (1000 + payId), notes: '' });
    }
  });
  const notifications = [
    { id: 1, parentId: 1, studentId: 2, type: 'Fee', title: 'Fee payment reminder', body: 'Laila Ahmed has an outstanding tuition balance. Please contact the school office to complete the payment.', isRead: false, createdAt: iso(addDays(new Date(), -2)) },
    { id: 2, parentId: null, studentId: 1, type: 'Grade', title: 'New grade published', body: 'Your Math Quiz 1 grade is now available. Open your dashboard to see your results.', isRead: false, createdAt: iso(addDays(new Date(), -1)) },
  ];
  return {
    users: [
      { id: 1, email: 'admin@school.local', password: 'Admin123!', role: 'Admin', fullName: 'School Admin', linkedId: null, isActive: true, createdAt: '2025-08-01' },
      { id: 2, email: 'ahmed@school.local', password: 'Teacher123!', role: 'Teacher', fullName: 'Ahmed Hassan', linkedId: 1, isActive: true, createdAt: '2025-08-01' },
      { id: 3, email: 'sara@school.local', password: 'Teacher123!', role: 'Teacher', fullName: 'Sara Ali', linkedId: 2, isActive: true, createdAt: '2025-08-01' },
      { id: 4, email: 'omar@school.local', password: 'Teacher123!', role: 'Teacher', fullName: 'Omar Khaled', linkedId: 3, isActive: true, createdAt: '2025-08-01' },
      { id: 5, email: 'student1@school.local', password: 'Student123!', role: 'Student', fullName: 'Adam Mohamed', linkedId: 1, isActive: true, createdAt: '2025-08-01' },
      { id: 6, email: 'parent1@school.local', password: 'Parent123!', role: 'Parent', fullName: 'Mohamed Ali', linkedId: 1, isActive: true, createdAt: '2025-08-01' },
      { id: 7, email: 'parent2@school.local', password: 'Parent123!', role: 'Parent', fullName: 'Hala Mostafa', linkedId: 2, isActive: true, createdAt: '2025-08-01' },
      { id: 8, email: 'affairs@school.local', password: 'Affairs123!', role: 'Affairs', fullName: 'Student Affairs', linkedId: null, isActive: true, createdAt: '2025-08-01' },
      { id: 9, email: 'accountant@school.local', password: 'Account123!', role: 'Accountant', fullName: 'School Accountant', linkedId: null, isActive: true, createdAt: '2025-08-01' },
    ],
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
    affairsPermissions: { 8: { ...DEFAULT_AFFAIRS_PERMISSIONS } },
    passwordResetTokens: [],
    fees,
    payments,
    notifications,
  };
}

// ---------------------------------------------------------------- store
let store;
try {
  store = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
} catch (e) {
  store = seed();
  fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2));
}
// Migrate older data.json files: users gain isActive/createdAt, and the
// affairs-permissions + password-reset stores are created if missing.
{
  let migrated = false;
  (store.users || []).forEach((u) => {
    if (u.isActive === undefined) { u.isActive = true; migrated = true; }
    if (!u.createdAt) { u.createdAt = '2025-08-01'; migrated = true; }
  });
  if (!store.affairsPermissions) { store.affairsPermissions = {}; migrated = true; }
  const affUser = (store.users || []).find((x) => x.role === 'Affairs');
  if (affUser && !store.affairsPermissions[String(affUser.id)]) {
    store.affairsPermissions[String(affUser.id)] = { ...DEFAULT_AFFAIRS_PERMISSIONS };
    migrated = true;
  }
  if (!store.passwordResetTokens) { store.passwordResetTokens = []; migrated = true; }
  // Migrate stores saved before fees/payments/notifications + Accountant.
  if (!Array.isArray(store.fees) || !Array.isArray(store.payments) || !Array.isArray(store.notifications)) {
    const fresh = seed();
    if (!Array.isArray(store.fees)) store.fees = fresh.fees;
    if (!Array.isArray(store.payments)) store.payments = fresh.payments;
    if (!Array.isArray(store.notifications)) store.notifications = fresh.notifications;
    migrated = true;
  }
  if (!(store.users || []).some((u) => u.email === 'accountant@school.local')) {
    const acct = seed().users.find((u) => u.email === 'accountant@school.local');
    if (acct) {
      if (store.users.some((u) => u.id === acct.id)) acct.id = store.users.reduce((m, x) => Math.max(m, x.id), 0) + 1;
      store.users.push(acct);
      migrated = true;
    }
  }
  if (migrated) fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2));
}
function save() { fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2)); }
function nextId(list) { return list.reduce((m, x) => Math.max(m, x.id), 0) + 1; }
function find(list, id) { return list.find((x) => x.id === Number(id)); }

// ---------------------------------------------------------------- http utils
function send(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  });
  res.end(body);
}
const ok = (data) => ({ isSuccess: true, data });
const fail = (code, message) => ({ isSuccess: false, error: { code, message } });
class ApiError extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }
const bad = (code, message, status = 400) => { throw new ApiError(status, code, message); };

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 1e6) req.destroy(); });
    req.on('end', () => {
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch (e) { reject(new ApiError(400, 'INVALID_JSON', 'Request body is not valid JSON.')); }
    });
    req.on('error', reject);
  });
}

// ---------------------------------------------------------------- auth
function makeToken(user) {
  return Buffer.from(JSON.stringify({ email: user.email, role: user.role, linkedId: user.linkedId, fullName: user.fullName })).toString('base64');
}
function authUser(req) {
  const h = req.headers.authorization || '';
  const m = h.match(/^Bearer\s+(.+)$/);
  if (!m) return null;
  try {
    const payload = JSON.parse(Buffer.from(m[1], 'base64').toString('utf8'));
    const u = store.users.find((x) => x.email === payload.email && x.role === payload.role);
    // A deactivated account's token stops working immediately.
    if (!u || u.isActive === false) return null;
    return { id: u.id, email: u.email, role: u.role, linkedId: u.linkedId, fullName: u.fullName };
  } catch (e) { return null; }
}
function requireAuth(req) {
  const u = authUser(req);
  if (!u) bad('UNAUTHORIZED', 'You must log in first.', 401);
  return u;
}
function requireRole(req, ...roles) {
  const u = requireAuth(req);
  if (!roles.includes(u.role)) bad('FORBIDDEN', 'Your role (' + u.role + ') cannot do this. The backend enforces role permissions.', 403);
  return u;
}
function publicUser(u) { return { email: u.email, role: u.role, fullName: u.fullName, linkedId: u.linkedId }; }

// ---------------------------------------------------------------- role scoping
// Every list GET is filtered by the caller's role (never just hidden in the UI).
// Helpers return null = "all", otherwise the allowed ids.
function teacherClassIds(user) {
  return [...new Set(store.assignments.filter((a) => a.teacherId === user.linkedId && a.isActive).map((a) => a.classId))];
}
function studentActiveEnrollment(studentId) {
  return store.enrollments.find((e) => e.studentId === studentId && e.status === 'Active');
}
function parentChildIds(user) {
  return store.studentParents.filter((l) => l.parentId === user.linkedId).map((l) => l.studentId);
}
function classIdsFor(user) {
  // Accountant reads class names for fee filters/reports (no academic data).
  if (user.role === 'Admin' || user.role === 'Affairs' || user.role === 'Accountant') return null;
  if (user.role === 'Teacher') return teacherClassIds(user);
  if (user.role === 'Student') { const e = studentActiveEnrollment(user.linkedId); return e ? [e.classId] : []; }
  if (user.role === 'Parent') {
    return [...new Set(parentChildIds(user).map((id) => { const e = studentActiveEnrollment(id); return e ? e.classId : null; }).filter(Boolean))];
  }
  return [];
}
function studentIdsFor(user) {
  // Accountant reads basic student info to issue fees (projection strips
  // address/phone; academic routes below still return nothing for them).
  if (user.role === 'Admin' || user.role === 'Affairs' || user.role === 'Accountant') return null;
  if (user.role === 'Teacher') {
    const cids = teacherClassIds(user);
    return [...new Set(store.enrollments.filter((e) => cids.includes(e.classId) && e.status === 'Active').map((e) => e.studentId))];
  }
  if (user.role === 'Student') return [user.linkedId];
  if (user.role === 'Parent') return parentChildIds(user);
  return [];
}
function enrollmentIdsFor(user) {
  const sids = studentIdsFor(user);
  if (sids === null) return null;
  return store.enrollments.filter((e) => sids.includes(e.studentId)).map((e) => e.id);
}
function scopedList(items, q) {
  let out = [...items];
  for (const [k, v] of Object.entries(q)) {
    if (v === '' || v === undefined) continue;
    out = out.filter((x) => String(x[k]) === String(v));
  }
  return ok(out);
}
// Out-of-scope single items look exactly like missing ones (404, no leak).
function requireVisible(idList, id, label) {
  if (idList !== null && !idList.includes(Number(id))) bad('NOT_FOUND', label + ' not found.', 404);
}
// Projections that strip private fields for limited roles.
function studentBasic(s) { return { id: s.id, fullName: s.fullName, dateOfBirth: s.dateOfBirth, gender: s.gender, isActive: s.isActive }; }
function parentBasic(p) {
  const u = store.users.find((x) => x.role === 'Parent' && x.linkedId === p.id);
  return { id: p.id, fullName: p.fullName, email: p.email, role: 'Parent', isActive: u ? u.isActive : true };
}
function teacherSubjects(teacherId) {
  const gsIds = [...new Set(store.assignments.filter((a) => a.teacherId === teacherId && a.isActive).map((a) => a.gradeSubjectId))];
  return gsIds.map((id) => { const gs = find(store.gradeSubjects, id); const s = gs && find(store.subjects, gs.subjectId); return s ? s.name : null; }).filter(Boolean);
}
function teacherEmail(teacherId) { const u = store.users.find((x) => x.role === 'Teacher' && x.linkedId === teacherId); return u ? u.email : ''; }
function teacherBasic(t) { return { id: t.id, fullName: t.fullName, email: teacherEmail(t.id), subjects: teacherSubjects(t.id), isActive: t.isActive }; }
function teacherNameSubjects(t) { return { id: t.id, fullName: t.fullName, subjects: teacherSubjects(t.id) }; }

// ---------------------------------------------------------------- handlers
function getByIdOr404(list, id, label) {
  const item = find(list, id);
  if (!item) bad('NOT_FOUND', label + ' not found.', 404);
  return item;
}
function listHandler(list) {
  return (req, q) => {
    let items = [...list];
    for (const [k, v] of Object.entries(q)) {
      if (v === '' || v === undefined) continue;
      items = items.filter((x) => String(x[k]) === String(v));
    }
    return ok(items);
  };
}
function getOneHandler(list, label) {
  return (req, q, id) => ok(getByIdOr404(list, id, label));
}
function deleteHandler(list, label, guard) {
  return (req, q, id) => {
    const item = getByIdOr404(list, id, label);
    if (guard) guard(item);
    const i = list.indexOf(item);
    list.splice(i, 1);
    save();
    return ok({ deleted: true, id: item.id });
  };
}

// --- Academic years (one Active year; endDate > startDate; unique name)
function createYear(b) {
  if (!b.name || !b.startDate || !b.endDate) bad('VALIDATION', 'Name, start date and end date are required.');
  if (b.endDate <= b.startDate) bad('VALIDATION', 'End date must be after start date.');
  if (store.academicYears.some((y) => y.name.toLowerCase() === String(b.name).toLowerCase())) bad('VALIDATION', 'An academic year with this name already exists.');
  const status = b.status || 'Planned';
  if (status === 'Active') store.academicYears.forEach((y) => { if (y.status === 'Active') y.status = 'Completed'; });
  const y = { id: nextId(store.academicYears), name: b.name, startDate: b.startDate, endDate: b.endDate, status };
  store.academicYears.push(y); save();
  return ok(y);
}
function updateYear(id, b) {
  const y = getByIdOr404(store.academicYears, id, 'Academic year');
  if (b.name && store.academicYears.some((x) => x.id !== y.id && x.name.toLowerCase() === String(b.name).toLowerCase())) bad('VALIDATION', 'An academic year with this name already exists.');
  const start = b.startDate || y.startDate, end = b.endDate || y.endDate;
  if (end <= start) bad('VALIDATION', 'End date must be after start date.');
  const linked = store.classes.some((c) => c.academicYearId === y.id) || store.enrollments.some((e) => e.academicYearId === y.id);
  if (linked && (b.startDate || b.endDate)) bad('BUSINESS_RULE', 'This year is linked to classes or students, so its dates cannot be changed.');
  if (b.status === 'Active' && y.status !== 'Active') store.academicYears.forEach((x) => { if (x.id !== y.id && x.status === 'Active') x.status = 'Completed'; });
  Object.assign(y, { name: b.name ?? y.name, startDate: start, endDate: end, status: b.status ?? y.status });
  save();
  return ok(y);
}

// --- Stages & grade levels
function createStage(b) {
  if (!b.name) bad('VALIDATION', 'Stage name is required.');
  if (store.stages.some((s) => s.name.toLowerCase() === String(b.name).toLowerCase())) bad('VALIDATION', 'A stage with this name already exists.');
  const s = { id: nextId(store.stages), name: b.name, isActive: b.isActive !== false };
  store.stages.push(s); save();
  return ok(s);
}
function updateStage(id, b) {
  const s = getByIdOr404(store.stages, id, 'Stage');
  if (b.name) s.name = b.name;
  if (b.isActive !== undefined) s.isActive = !!b.isActive;
  save();
  return ok(s);
}
function createGradeLevel(b) {
  if (!b.name || !b.stageId) bad('VALIDATION', 'Grade name and stage are required.');
  getByIdOr404(store.stages, b.stageId, 'Stage');
  if (store.gradeLevels.some((g) => g.stageId === Number(b.stageId) && g.name.toLowerCase() === String(b.name).toLowerCase())) bad('VALIDATION', 'This grade name already exists in this stage.');
  const g = { id: nextId(store.gradeLevels), name: b.name, stageId: Number(b.stageId), isActive: b.isActive !== false };
  store.gradeLevels.push(g); save();
  return ok(g);
}
function updateGradeLevel(id, b) {
  const g = getByIdOr404(store.gradeLevels, id, 'Grade level');
  if (b.name) g.name = b.name;
  if (b.stageId) g.stageId = Number(b.stageId);
  if (b.isActive !== undefined) g.isActive = !!b.isActive;
  save();
  return ok(g);
}

// --- Subjects & grade subjects
function createSubject(b) {
  if (!b.name) bad('VALIDATION', 'Subject name is required.');
  if (store.subjects.some((s) => s.name.toLowerCase() === String(b.name).toLowerCase())) bad('VALIDATION', 'A subject with this name already exists.');
  const s = { id: nextId(store.subjects), name: b.name, isActive: b.isActive !== false };
  store.subjects.push(s); save();
  return ok(s);
}
function updateSubject(id, b) {
  const s = getByIdOr404(store.subjects, id, 'Subject');
  if (b.name) s.name = b.name;
  if (b.isActive !== undefined) s.isActive = !!b.isActive;
  save();
  return ok(s);
}
function createGradeSubject(b) {
  getByIdOr404(store.subjects, b.subjectId, 'Subject');
  getByIdOr404(store.gradeLevels, b.gradeLevelId, 'Grade level');
  getByIdOr404(store.academicYears, b.academicYearId, 'Academic year');
  if (store.gradeSubjects.some((x) => x.subjectId === Number(b.subjectId) && x.gradeLevelId === Number(b.gradeLevelId) && x.academicYearId === Number(b.academicYearId))) bad('VALIDATION', 'This subject is already assigned to this grade in this year.');
  const gs = { id: nextId(store.gradeSubjects), subjectId: Number(b.subjectId), gradeLevelId: Number(b.gradeLevelId), academicYearId: Number(b.academicYearId) };
  store.gradeSubjects.push(gs); save();
  return ok(gs);
}

// --- Students
function createStudent(b) {
  if (!b.fullName || !b.dateOfBirth || !b.gender) bad('VALIDATION', 'Full name, date of birth and gender are required.');
  const s = { id: nextId(store.students), fullName: b.fullName, dateOfBirth: b.dateOfBirth, gender: b.gender, address: b.address || '', phoneNumber: b.phoneNumber || '', isActive: b.isActive !== false };
  store.students.push(s); save();
  return ok(s);
}
function updateStudent(id, b) {
  const s = getByIdOr404(store.students, id, 'Student');
  Object.assign(s, { fullName: b.fullName ?? s.fullName, dateOfBirth: b.dateOfBirth ?? s.dateOfBirth, gender: b.gender ?? s.gender, address: b.address ?? s.address, phoneNumber: b.phoneNumber ?? s.phoneNumber, isActive: b.isActive !== undefined ? !!b.isActive : s.isActive });
  save();
  return ok(s);
}

// --- Parents
function createParent(b) {
  if (!b.fullName || !b.phoneNumber) bad('VALIDATION', 'Full name and phone number are required.');
  const p = { id: nextId(store.parents), fullName: b.fullName, phoneNumber: b.phoneNumber, email: b.email || '', address: b.address || '' };
  store.parents.push(p); save();
  return ok(p);
}
function updateParent(id, b) {
  const p = getByIdOr404(store.parents, id, 'Parent');
  Object.assign(p, { fullName: b.fullName ?? p.fullName, phoneNumber: b.phoneNumber ?? p.phoneNumber, email: b.email ?? p.email, address: b.address ?? p.address });
  save();
  return ok(p);
}
function linkParent(b) {
  getByIdOr404(store.students, b.studentId, 'Student');
  getByIdOr404(store.parents, b.parentId, 'Parent');
  if (store.studentParents.some((x) => x.studentId === Number(b.studentId) && x.parentId === Number(b.parentId))) bad('VALIDATION', 'This parent is already linked to this student.');
  const link = { id: nextId(store.studentParents), studentId: Number(b.studentId), parentId: Number(b.parentId), relationshipType: b.relationshipType || 'Parent', isPrimaryContact: !!b.isPrimaryContact, canReceiveNotifications: b.canReceiveNotifications !== false };
  store.studentParents.push(link); save();
  return ok(link);
}

// --- Teachers (phone unique)
function createTeacher(b) {
  if (!b.fullName || !b.phoneNumber) bad('VALIDATION', 'Full name and phone number are required.');
  if (store.teachers.some((t) => t.phoneNumber === b.phoneNumber)) bad('VALIDATION', 'This phone number is already used by another teacher.');
  const t = { id: nextId(store.teachers), fullName: b.fullName, address: b.address || '', phoneNumber: b.phoneNumber, hireDate: b.hireDate || new Date().toISOString().slice(0, 10), isActive: b.isActive !== false };
  store.teachers.push(t); save();
  return ok(t);
}
function updateTeacher(id, b) {
  const t = getByIdOr404(store.teachers, id, 'Teacher');
  if (b.phoneNumber && store.teachers.some((x) => x.id !== t.id && x.phoneNumber === b.phoneNumber)) bad('VALIDATION', 'This phone number is already used by another teacher.');
  Object.assign(t, { fullName: b.fullName ?? t.fullName, address: b.address ?? t.address, phoneNumber: b.phoneNumber ?? t.phoneNumber, hireDate: b.hireDate ?? t.hireDate, isActive: b.isActive !== undefined ? !!b.isActive : t.isActive });
  save();
  return ok(t);
}

// --- Classes
function activeYear() { return store.academicYears.find((y) => y.status === 'Active'); }
function createClass(b) {
  if (!b.name || !b.capacity || !b.academicYearId || !b.gradeLevelId) bad('VALIDATION', 'Name, capacity, academic year and grade level are required.');
  if (Number(b.capacity) <= 0) bad('VALIDATION', 'Capacity must be greater than zero.');
  const year = getByIdOr404(store.academicYears, b.academicYearId, 'Academic year');
  getByIdOr404(store.gradeLevels, b.gradeLevelId, 'Grade level');
  if (year.status === 'Cancelled' || year.status === 'Completed') bad('BUSINESS_RULE', 'You cannot create a class in a ' + year.status.toLowerCase() + ' academic year.');
  if (store.classes.some((c) => c.academicYearId === Number(b.academicYearId) && c.gradeLevelId === Number(b.gradeLevelId) && c.name.toLowerCase() === String(b.name).toLowerCase())) bad('VALIDATION', 'A class with this name already exists in this grade and year.');
  const c = { id: nextId(store.classes), name: b.name, capacity: Number(b.capacity), academicYearId: Number(b.academicYearId), gradeLevelId: Number(b.gradeLevelId), isActive: b.isActive !== false };
  store.classes.push(c); save();
  return ok(c);
}
function updateClass(id, b) {
  const c = getByIdOr404(store.classes, id, 'Class');
  if (b.capacity !== undefined && Number(b.capacity) <= 0) bad('VALIDATION', 'Capacity must be greater than zero.');
  const enrolled = store.enrollments.filter((e) => e.classId === c.id && e.status === 'Active').length;
  if (b.capacity !== undefined && Number(b.capacity) < enrolled) bad('BUSINESS_RULE', 'Capacity cannot be smaller than the ' + enrolled + ' students already enrolled.');
  Object.assign(c, { name: b.name ?? c.name, capacity: b.capacity !== undefined ? Number(b.capacity) : c.capacity, academicYearId: b.academicYearId !== undefined ? Number(b.academicYearId) : c.academicYearId, gradeLevelId: b.gradeLevelId !== undefined ? Number(b.gradeLevelId) : c.gradeLevelId, isActive: b.isActive !== undefined ? !!b.isActive : c.isActive });
  save();
  return ok(c);
}

// --- Enrollments (one active per student per year; capacity; year must match class)
function createEnrollment(b) {
  const student = getByIdOr404(store.students, b.studentId, 'Student');
  const cls = getByIdOr404(store.classes, b.classId, 'Class');
  const year = getByIdOr404(store.academicYears, b.academicYearId || cls.academicYearId, 'Academic year');
  if (!student.isActive) bad('BUSINESS_RULE', 'This student is inactive.');
  if (year.status === 'Cancelled') bad('BUSINESS_RULE', 'You cannot enroll students in a cancelled academic year.');
  if (cls.academicYearId !== year.id) bad('BUSINESS_RULE', 'The class belongs to a different academic year than the enrollment year.');
  if (store.enrollments.some((e) => e.studentId === student.id && e.academicYearId === year.id && e.status === 'Active')) bad('BUSINESS_RULE', 'This student already has an active enrollment in this academic year.');
  const count = store.enrollments.filter((e) => e.classId === cls.id && e.status === 'Active').length;
  if (count >= cls.capacity) bad('BUSINESS_RULE', 'Class ' + cls.name + ' is full (' + cls.capacity + ' students).');
  const e = { id: nextId(store.enrollments), studentId: student.id, classId: cls.id, academicYearId: year.id, enrollmentDate: b.enrollmentDate || new Date().toISOString().slice(0, 10), status: 'Active' };
  store.enrollments.push(e); save();
  return ok(e);
}
function transferEnrollment(id, b) {
  const e = getByIdOr404(store.enrollments, id, 'Enrollment');
  const cls = getByIdOr404(store.classes, b.classId, 'Class');
  if (cls.academicYearId !== e.academicYearId) bad('BUSINESS_RULE', 'The new class belongs to a different academic year.');
  const count = store.enrollments.filter((x) => x.classId === cls.id && x.status === 'Active').length;
  if (count >= cls.capacity) bad('BUSINESS_RULE', 'Class ' + cls.name + ' is full (' + cls.capacity + ' students).');
  e.status = 'Transferred';
  const ne = { id: nextId(store.enrollments), studentId: e.studentId, classId: cls.id, academicYearId: e.academicYearId, enrollmentDate: new Date().toISOString().slice(0, 10), status: 'Active' };
  store.enrollments.push(ne); save();
  return ok(ne);
}

// --- Teaching assignments
function createAssignment(b) {
  getByIdOr404(store.teachers, b.teacherId, 'Teacher');
  const cls = getByIdOr404(store.classes, b.classId, 'Class');
  const gs = getByIdOr404(store.gradeSubjects, b.gradeSubjectId, 'Grade subject');
  if (gs.gradeLevelId !== cls.gradeLevelId || gs.academicYearId !== cls.academicYearId) bad('BUSINESS_RULE', 'This subject is not assigned to the grade and year of this class.');
  if (store.assignments.some((a) => a.teacherId === Number(b.teacherId) && a.classId === Number(b.classId) && a.gradeSubjectId === Number(b.gradeSubjectId) && a.isActive)) bad('BUSINESS_RULE', 'This teacher already has an active assignment for this class and subject.');
  const a = { id: nextId(store.assignments), teacherId: Number(b.teacherId), classId: Number(b.classId), gradeSubjectId: Number(b.gradeSubjectId), assignedDate: b.assignedDate || new Date().toISOString().slice(0, 10), endDate: b.endDate || null, isActive: true };
  store.assignments.push(a); save();
  return ok(a);
}
function updateAssignment(id, b) {
  const a = getByIdOr404(store.assignments, id, 'Assignment');
  if (b.isActive === false && a.isActive) { a.isActive = false; a.endDate = new Date().toISOString().slice(0, 10); }
  else if (b.isActive === true) a.isActive = true;
  if (b.endDate !== undefined) a.endDate = b.endDate;
  save();
  return ok(a);
}

// --- Attendance (one record per enrollment per day; teacher only own classes)
function teacherOwnsClass(user, classId) {
  if (user.role === 'Admin') return true;
  if (user.role !== 'Teacher') return false;
  return store.assignments.some((a) => a.teacherId === user.linkedId && a.classId === classId && a.isActive);
}
function createAttendance(req, b) {
  const user = requireAuth(req);
  const enr = getByIdOr404(store.enrollments, b.studentEnrollmentId, 'Enrollment');
  if (enr.status !== 'Active') bad('BUSINESS_RULE', 'This enrollment is not active.');
  if (!teacherOwnsClass(user, enr.classId) && user.role !== 'Admin') bad('FORBIDDEN', 'You can only record attendance for classes assigned to you.', 403);
  if (!b.date) bad('VALIDATION', 'Date is required.');
  if (!['Present', 'Absent', 'Late', 'Excused'].includes(b.status)) bad('VALIDATION', 'Status must be Present, Absent, Late or Excused.');
  if (store.attendance.some((a) => a.studentEnrollmentId === enr.id && a.date === b.date)) bad('BUSINESS_RULE', 'Attendance for this student on ' + b.date + ' was already recorded.');
  const a = { id: nextId(store.attendance), studentEnrollmentId: enr.id, date: b.date, status: b.status, notes: b.notes || '', recordedByTeacherId: user.role === 'Teacher' ? user.linkedId : (b.recordedByTeacherId || null) };
  store.attendance.push(a);
  if (a.status === 'Absent') notifyAbsence(enr, a.date);
  save();
  return ok(a);
}
function updateAttendance(req, id, b) {
  const user = requireAuth(req);
  const a = getByIdOr404(store.attendance, id, 'Attendance record');
  const enr = getByIdOr404(store.enrollments, a.studentEnrollmentId, 'Enrollment');
  if (!teacherOwnsClass(user, enr.classId) && user.role !== 'Admin') bad('FORBIDDEN', 'You can only edit attendance for classes assigned to you.', 403);
  if (b.status && !['Present', 'Absent', 'Late', 'Excused'].includes(b.status)) bad('VALIDATION', 'Status must be Present, Absent, Late or Excused.');
  const wasAbsent = a.status === 'Absent';
  if (b.status) a.status = b.status;
  if (b.notes !== undefined) a.notes = b.notes;
  if (a.status === 'Absent' && !wasAbsent) notifyAbsence(enr, a.date);
  save();
  return ok(a);
}

// --- Assessments & grades (score within 0..MaxScore; teacher only own class+subject)
function createAssessment(req, b) {
  const user = requireAuth(req);
  if (!b.name || !b.gradeSubjectId || !b.classId || !b.assessmentDate || b.maxScore === undefined) bad('VALIDATION', 'Name, subject, class, date and max score are required.');
  if (Number(b.maxScore) <= 0) bad('VALIDATION', 'Max score must be greater than zero.');
  const cls = getByIdOr404(store.classes, b.classId, 'Class');
  const gs = getByIdOr404(store.gradeSubjects, b.gradeSubjectId, 'Grade subject');
  if (gs.gradeLevelId !== cls.gradeLevelId || gs.academicYearId !== cls.academicYearId) bad('BUSINESS_RULE', 'This subject is not assigned to the grade and year of this class.');
  if (user.role === 'Teacher' && !store.assignments.some((a) => a.teacherId === user.linkedId && a.classId === cls.id && a.gradeSubjectId === gs.id && a.isActive)) bad('FORBIDDEN', 'You can only create assessments for subjects and classes assigned to you.', 403);
  const a = { id: nextId(store.assessments), name: b.name, gradeSubjectId: Number(b.gradeSubjectId), classId: Number(b.classId), assessmentDate: b.assessmentDate, maxScore: Number(b.maxScore) };
  store.assessments.push(a); save();
  return ok(a);
}
function createGrade(req, b) {
  const user = requireAuth(req);
  const as = getByIdOr404(store.assessments, b.assessmentId, 'Assessment');
  const enr = getByIdOr404(store.enrollments, b.studentEnrollmentId, 'Enrollment');
  if (enr.classId !== as.classId) bad('BUSINESS_RULE', 'This student is not enrolled in the class of this assessment.');
  if (user.role === 'Teacher' && !store.assignments.some((a) => a.teacherId === user.linkedId && a.classId === as.classId && a.gradeSubjectId === as.gradeSubjectId && a.isActive)) bad('FORBIDDEN', 'You can only enter grades for subjects and classes assigned to you.', 403);
  if (b.score === undefined || b.score === null || Number(b.score) < 0) bad('VALIDATION', 'Score cannot be negative.');
  if (Number(b.score) > as.maxScore) bad('VALIDATION', 'Score (' + b.score + ') cannot be greater than the max score (' + as.maxScore + ').');
  const existing = store.grades.find((g) => g.assessmentId === as.id && g.studentEnrollmentId === enr.id);
  if (existing) { existing.score = Number(b.score); if (b.notes !== undefined) existing.notes = b.notes; save(); return ok(existing); }
  const g = { id: nextId(store.grades), assessmentId: as.id, studentEnrollmentId: enr.id, score: Number(b.score), notes: b.notes || '' };
  store.grades.push(g); save();
  return ok(g);
}

// --- Timetable (no teacher/class overlap on the same day)
function minutes(t) { const [h, m] = t.split(':').map(Number); return h * 60 + m; }
function overlaps(aStart, aEnd, bStart, bEnd) { return minutes(aStart) < minutes(bEnd) && minutes(bStart) < minutes(aEnd); }
function createTimetable(b) {
  if (!b.classId || !b.gradeSubjectId || !b.teacherId || !b.dayOfWeek || !b.startTime || !b.endTime) bad('VALIDATION', 'Class, subject, teacher, day, start and end time are required.');
  if (minutes(b.endTime) <= minutes(b.startTime)) bad('VALIDATION', 'End time must be after start time.');
  const cls = getByIdOr404(store.classes, b.classId, 'Class');
  const gs = getByIdOr404(store.gradeSubjects, b.gradeSubjectId, 'Grade subject');
  getByIdOr404(store.teachers, b.teacherId, 'Teacher');
  if (!store.assignments.some((a) => a.teacherId === Number(b.teacherId) && a.classId === Number(b.classId) && a.gradeSubjectId === Number(b.gradeSubjectId) && a.isActive)) bad('BUSINESS_RULE', 'This lesson must be linked to a valid teaching assignment (teacher + class + subject).');
  const sameDay = store.timetable.filter((t) => t.dayOfWeek === b.dayOfWeek);
  if (sameDay.some((t) => t.teacherId === Number(b.teacherId) && overlaps(t.startTime, t.endTime, b.startTime, b.endTime))) bad('BUSINESS_RULE', 'This teacher already has a lesson at this time on ' + b.dayOfWeek + '.');
  if (sameDay.some((t) => t.classId === Number(b.classId) && overlaps(t.startTime, t.endTime, b.startTime, b.endTime))) bad('BUSINESS_RULE', 'Class ' + cls.name + ' already has a lesson at this time on ' + b.dayOfWeek + '.');
  const t = { id: nextId(store.timetable), classId: Number(b.classId), gradeSubjectId: Number(b.gradeSubjectId), teacherId: Number(b.teacherId), dayOfWeek: b.dayOfWeek, startTime: b.startTime, endTime: b.endTime, room: b.room || '' };
  store.timetable.push(t); save();
  return ok(t);
}
function updateTimetable(id, b) {
  const t = getByIdOr404(store.timetable, id, 'Timetable entry');
  const merged = { ...t, ...b };
  const others = store.timetable.filter((x) => x.id !== t.id && x.dayOfWeek === merged.dayOfWeek);
  if (others.some((x) => x.teacherId === Number(merged.teacherId) && overlaps(x.startTime, x.endTime, merged.startTime, merged.endTime))) bad('BUSINESS_RULE', 'This teacher already has a lesson at this time on ' + merged.dayOfWeek + '.');
  if (others.some((x) => x.classId === Number(merged.classId) && overlaps(x.startTime, x.endTime, merged.startTime, merged.endTime))) bad('BUSINESS_RULE', 'This class already has a lesson at this time on ' + merged.dayOfWeek + '.');
  Object.assign(t, merged);
  save();
  return ok(t);
}

// --- Announcements
function createAnnouncement(b) {
  if (!b.title || !b.body) bad('VALIDATION', 'Title and body are required.');
  const a = { id: nextId(store.announcements), title: b.title, body: b.body, targetRole: b.targetRole || 'All', createdAt: new Date().toISOString().slice(0, 10) };
  store.announcements.push(a); save();
  return ok(a);
}
function updateAnnouncement(id, b) {
  const a = getByIdOr404(store.announcements, id, 'Announcement');
  Object.assign(a, { title: b.title ?? a.title, body: b.body ?? a.body, targetRole: b.targetRole ?? a.targetRole });
  save();
  return ok(a);
}
function visibleAnnouncements(user) {
  return store.announcements.filter((a) => a.targetRole === 'All' || a.targetRole === user.role);
}

// ---------------------------------------------------------------- fees, payments, notifications, results
function todayStr() { return new Date().toISOString().slice(0, 10); }
function feePaidAmount(feeId) {
  return (store.payments || []).filter((p) => p.feeId === feeId).reduce((s, p) => s + Number(p.amount || 0), 0);
}
// paidAmount / remaining / status are always derived from payments.
function enrichFee(fee) {
  const paidAmount = feePaidAmount(fee.id);
  const remaining = Math.max(0, Number(fee.amount) - paidAmount);
  let status;
  if (remaining <= 0) status = 'Paid';
  else if (fee.dueDate && fee.dueDate < todayStr()) status = 'Overdue';
  else if (paidAmount > 0) status = 'Partial';
  else status = 'Unpaid';
  const student = find(store.students, fee.studentId);
  const enr = store.enrollments.find((e) => e.studentId === fee.studentId && e.status === 'Active');
  const cls = enr ? find(store.classes, enr.classId) : null;
  return { ...fee, studentName: student ? student.fullName : '—', classId: cls ? cls.id : null, className: cls ? cls.name : '—', paidAmount, remaining, status };
}
function enrichPayment(p) {
  const fee = find(store.fees || [], p.feeId);
  const student = fee ? find(store.students, fee.studentId) : null;
  return { ...p, studentId: fee ? fee.studentId : null, studentName: student ? student.fullName : '—', feeTitle: fee ? fee.title : '—' };
}
function feesSummary(fees) {
  const active = fees.filter((f) => f.isActive !== false);
  const totalDue = active.reduce((s, f) => s + Number(f.amount), 0);
  const totalCollected = active.reduce((s, f) => s + f.paidAmount, 0);
  const overdue = active.filter((f) => f.status === 'Overdue');
  return {
    totalDue, totalCollected, outstanding: totalDue - totalCollected,
    overdueCount: overdue.length,
    overdueAmount: overdue.reduce((s, f) => s + f.remaining, 0),
    feesCount: active.length,
    paidCount: active.filter((f) => f.status === 'Paid').length,
    partialCount: active.filter((f) => f.status === 'Partial').length,
    unpaidCount: active.filter((f) => f.status === 'Unpaid').length,
  };
}
// Send Absence Notifications: one per linked parent who opted in,
// de-duplicated per student/day so re-saving never spams parents.
function notifyAbsence(enrollment, date) {
  const student = find(store.students, enrollment.studentId);
  const name = student ? student.fullName : 'Your child';
  store.studentParents
    .filter((l) => l.studentId === enrollment.studentId && l.canReceiveNotifications)
    .forEach((l) => {
      const body = name + ' was marked Absent on ' + date + '. Please contact the school if this is unexpected.';
      const exists = (store.notifications || []).some((n) => n.type === 'Absence' && n.parentId === l.parentId && n.studentId === enrollment.studentId && n.body === body);
      if (!exists) {
        store.notifications.push({ id: nextId(store.notifications), parentId: l.parentId, studentId: enrollment.studentId, type: 'Absence', title: 'Absence notification', body, isRead: false, createdAt: todayStr() });
      }
    });
}
function letterGrade(pct) {
  if (pct === null || pct === undefined) return null;
  if (pct >= 90) return 'A';
  if (pct >= 80) return 'B';
  if (pct >= 70) return 'C';
  if (pct >= 60) return 'D';
  return 'F';
}
function resultsFor(studentId) {
  const student = find(store.students, studentId);
  const enrIds = store.enrollments.filter((e) => e.studentId === Number(studentId)).map((e) => e.id);
  const myGrades = store.grades.filter((g) => enrIds.includes(g.studentEnrollmentId));
  const bySubject = {};
  let totalScore = 0, totalMax = 0;
  myGrades.forEach((g) => {
    const as = find(store.assessments, g.assessmentId);
    if (!as || !as.maxScore) return;
    const gs = find(store.gradeSubjects, as.gradeSubjectId);
    const subject = gs ? find(store.subjects, gs.subjectId) : null;
    const key = subject ? subject.id : 0;
    if (!bySubject[key]) bySubject[key] = { subjectId: key, subjectName: subject ? subject.name : '—', pctSum: 0, assessmentCount: 0, totalScore: 0, totalMaxScore: 0 };
    bySubject[key].pctSum += (g.score / as.maxScore) * 100;
    bySubject[key].assessmentCount += 1;
    bySubject[key].totalScore += g.score;
    bySubject[key].totalMaxScore += as.maxScore;
    totalScore += g.score; totalMax += as.maxScore;
  });
  const subjects = Object.values(bySubject).map((s) => {
    const percentage = Math.round((s.pctSum / s.assessmentCount) * 10) / 10;
    return { subjectId: s.subjectId, subjectName: s.subjectName, percentage, letterGrade: letterGrade(percentage), assessmentCount: s.assessmentCount, totalScore: s.totalScore, totalMaxScore: s.totalMaxScore };
  }).sort((a, b) => a.subjectName.localeCompare(b.subjectName));
  const overallPercentage = totalMax ? Math.round((totalScore / totalMax) * 1000) / 10 : null;
  const enr = store.enrollments.find((e) => e.studentId === Number(studentId) && e.status === 'Active');
  const cls = enr ? find(store.classes, enr.classId) : null;
  return { studentId: Number(studentId), studentName: student ? student.fullName : '—', className: cls ? cls.name : null, subjects, overallPercentage, letterGrade: letterGrade(overallPercentage), assessmentCount: myGrades.length };
}
function createFee(b) {
  getByIdOr404(store.students, b.studentId, 'Student');
  getByIdOr404(store.academicYears, b.academicYearId, 'Academic year');
  if (!b.title) bad('VALIDATION', 'Fee title is required.');
  if (b.amount === undefined || Number(b.amount) <= 0) bad('VALIDATION', 'Fee amount must be greater than zero.');
  if (!b.dueDate) bad('VALIDATION', 'Due date is required.');
  const fee = { id: nextId(store.fees), studentId: Number(b.studentId), academicYearId: Number(b.academicYearId), title: b.title, amount: Number(b.amount), dueDate: b.dueDate, notes: b.notes || '', isActive: b.isActive !== false };
  store.fees.push(fee); save();
  return ok(enrichFee(fee));
}
function updateFee(id, b) {
  const fee = getByIdOr404(store.fees, id, 'Fee');
  if (b.studentId !== undefined) getByIdOr404(store.students, b.studentId, 'Student');
  if (b.academicYearId !== undefined) getByIdOr404(store.academicYears, b.academicYearId, 'Academic year');
  if (b.amount !== undefined) {
    if (Number(b.amount) <= 0) bad('VALIDATION', 'Fee amount must be greater than zero.');
    const paid = feePaidAmount(fee.id);
    if (Number(b.amount) < paid) bad('BUSINESS_RULE', 'Fee amount cannot be less than the ' + paid + ' EGP already paid.');
  }
  Object.assign(fee, {
    studentId: b.studentId !== undefined ? Number(b.studentId) : fee.studentId,
    academicYearId: b.academicYearId !== undefined ? Number(b.academicYearId) : fee.academicYearId,
    title: b.title !== undefined ? b.title : fee.title,
    amount: b.amount !== undefined ? Number(b.amount) : fee.amount,
    dueDate: b.dueDate !== undefined ? b.dueDate : fee.dueDate,
    notes: b.notes !== undefined ? b.notes : fee.notes,
    isActive: b.isActive !== undefined ? !!b.isActive : fee.isActive,
  });
  save();
  return ok(enrichFee(fee));
}
function createPayment(b) {
  const fee = getByIdOr404(store.fees || [], b.feeId, 'Fee');
  if (fee.isActive === false) bad('BUSINESS_RULE', 'This fee is inactive and cannot accept payments.');
  if (b.amount === undefined || Number(b.amount) <= 0) bad('VALIDATION', 'Payment amount must be greater than zero.');
  const remaining = Math.max(0, Number(fee.amount) - feePaidAmount(fee.id));
  if (Number(b.amount) > remaining) bad('BUSINESS_RULE', 'Payment of ' + b.amount + ' EGP exceeds the remaining balance of ' + remaining + ' EGP for this fee.');
  if (b.method && !['Cash', 'Card', 'Transfer'].includes(b.method)) bad('VALIDATION', 'Method must be Cash, Card or Transfer.');
  const payment = { id: nextId(store.payments), feeId: fee.id, amount: Number(b.amount), paymentDate: b.paymentDate || todayStr(), method: b.method || 'Cash', reference: b.reference || '', notes: b.notes || '' };
  store.payments.push(payment); save();
  const after = enrichFee(fee);
  return ok({ ...enrichPayment(payment), feeRemaining: after.remaining, feeStatus: after.status });
}
function dashboardAccountant() {
  const summary = feesSummary((store.fees || []).map(enrichFee));
  const recentPayments = (store.payments || []).slice()
    .sort((a, b) => String(b.paymentDate).localeCompare(String(a.paymentDate)) || b.id - a.id)
    .slice(0, 8).map(enrichPayment);
  return ok({ ...summary, recentPayments });
}
function reportFees() {
  const all = (store.fees || []).map(enrichFee);
  const summary = feesSummary(all);
  const perClass = store.classes.map((c) => {
    const s = feesSummary(all.filter((f) => f.classId === c.id && f.isActive !== false));
    return { classId: c.id, className: c.name, totalDue: s.totalDue, totalCollected: s.totalCollected, outstanding: s.outstanding, overdueCount: s.overdueCount, feesCount: s.feesCount };
  });
  const overdue = all.filter((f) => f.status === 'Overdue' && f.isActive !== false)
    .sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)));
  return ok({ ...summary, perClass, overdue });
}
function reportStudents() {
  const perClass = store.classes.map((c) => ({
    classId: c.id, className: c.name, gradeLevelId: c.gradeLevelId,
    students: store.enrollments.filter((e) => e.classId === c.id && e.status === 'Active').length,
  }));
  const perStage = store.stages.map((st) => {
    const gradeIds = store.gradeLevels.filter((g) => g.stageId === st.id).map((g) => g.id);
    const classIds = store.classes.filter((c) => gradeIds.includes(c.gradeLevelId)).map((c) => c.id);
    return { stageId: st.id, stageName: st.name, students: store.enrollments.filter((e) => classIds.includes(e.classId) && e.status === 'Active').length };
  });
  return ok({
    totalStudents: store.students.length,
    totalActive: store.students.filter((s) => s.isActive).length,
    totalEnrolled: store.enrollments.filter((e) => e.status === 'Active').length,
    perClass, perStage,
  });
}

// ---------------------------------------------------------------- dashboards
function attendancePct(records) {
  if (!records.length) return null;
  const present = records.filter((r) => r.status === 'Present' || r.status === 'Late').length;
  return Math.round((present / records.length) * 100);
}
function dashboardAdmin() {
  const year = activeYear();
  const recent = [...store.enrollments].slice(-5).reverse().map((e) => {
    const s = find(store.students, e.studentId), c = find(store.classes, e.classId);
    return { text: (s ? s.fullName : 'Student') + ' enrolled in ' + (c ? c.name : 'a class'), date: e.enrollmentDate };
  });
  return ok({
    totalStudents: store.students.filter((s) => s.isActive).length,
    totalTeachers: store.teachers.filter((t) => t.isActive).length,
    activeClasses: store.classes.filter((c) => c.isActive).length,
    currentAcademicYear: year ? year.name : null,
    attendanceRate: attendancePct(store.attendance),
    recentActivities: recent,
  });
}
function myClassesForTeacher(teacherId) {
  const ids = [...new Set(store.assignments.filter((a) => a.teacherId === teacherId && a.isActive).map((a) => a.classId))];
  return ids.map((id) => find(store.classes, id)).filter(Boolean);
}
function dashboardTeacher(user) {
  const classes = myClassesForTeacher(user.linkedId);
  const subjects = [...new Set(store.assignments.filter((a) => a.teacherId === user.linkedId && a.isActive).map((a) => find(store.gradeSubjects, a.gradeSubjectId))).filter(Boolean)]
    .map((gs) => find(store.subjects, gs.subjectId)).filter(Boolean);
  const todayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date().getDay()];
  const todaysSchedule = store.timetable.filter((t) => t.teacherId === user.linkedId && t.dayOfWeek === todayName);
  const today = new Date().toISOString().slice(0, 10);
  const attendanceTasks = classes.map((c) => {
    const enrIds = store.enrollments.filter((e) => e.classId === c.id && e.status === 'Active').map((e) => e.id);
    const done = store.attendance.some((a) => enrIds.includes(a.studentEnrollmentId) && a.date === today);
    return { classId: c.id, className: c.name, date: today, recorded: done };
  });
  return ok({ myClasses: classes, mySubjects: subjects, todaysSchedule, attendanceTasks });
}
function studentEnrollment(studentId) {
  return store.enrollments.find((e) => e.studentId === studentId && e.status === 'Active');
}
function dashboardStudent(user) {
  const student = find(store.students, user.linkedId);
  const enr = studentEnrollment(user.linkedId);
  const cls = enr ? find(store.classes, enr.classId) : null;
  const gradeSubjects = cls ? store.gradeSubjects.filter((gs) => gs.gradeLevelId === cls.gradeLevelId && gs.academicYearId === cls.academicYearId) : [];
  const mySubjects = gradeSubjects.map((gs) => find(store.subjects, gs.subjectId)).filter(Boolean);
  const myAttendance = enr ? store.attendance.filter((a) => a.studentEnrollmentId === enr.id) : [];
  const myGrades = enr ? store.grades.filter((g) => g.studentEnrollmentId === enr.id).map((g) => ({ ...g, assessment: find(store.assessments, g.assessmentId) })) : [];
  const myTimetable = cls ? store.timetable.filter((t) => t.classId === cls.id) : [];
  return ok({ student, myClass: cls, mySubjects, attendanceRate: attendancePct(myAttendance), myGrades, myTimetable });
}
function dashboardParent(user) {
  const links = store.studentParents.filter((l) => l.parentId === user.linkedId);
  const children = links.map((l) => {
    const s = find(store.students, l.studentId);
    const enr = studentEnrollment(l.studentId);
    const cls = enr ? find(store.classes, enr.classId) : null;
    const att = enr ? store.attendance.filter((a) => a.studentEnrollmentId === enr.id) : [];
    const grades = enr ? store.grades.filter((g) => g.studentEnrollmentId === enr.id).map((g) => ({ ...g, assessment: find(store.assessments, g.assessmentId) })) : [];
    const timetable = cls ? store.timetable.filter((t) => t.classId === cls.id) : [];
    return { student: s, relationshipType: l.relationshipType, myClass: cls, attendanceRate: attendancePct(att), grades, timetable };
  });
  return ok({ children });
}
function dashboardAffairs() {
  const totalStudents = store.students.filter((s) => s.isActive).length;
  const activeEnrollments = store.enrollments.filter((e) => e.status === 'Active').length;
  const enrolledIds = new Set(store.enrollments.filter((e) => e.status === 'Active').map((e) => e.studentId));
  const unenrolledStudents = store.students.filter((s) => s.isActive && !enrolledIds.has(s.id)).length;
  const recentEnrollments = [...store.enrollments].slice(-5).reverse().map((e) => {
    const s = find(store.students, e.studentId), c = find(store.classes, e.classId);
    return { text: (s ? s.fullName : 'Student') + ' enrolled in ' + (c ? c.name : 'a class'), date: e.enrollmentDate };
  });
  return ok({ totalStudents, activeEnrollments, unenrolledStudents, recentEnrollments });
}

// ---------------------------------------------------------------- reports
function reportAttendance(classIds) {
  const classes = classIds ? store.classes.filter((c) => classIds.includes(c.id)) : store.classes;
  return ok(classes.map((c) => {
    const enrIds = store.enrollments.filter((e) => e.classId === c.id).map((e) => e.id);
    const recs = store.attendance.filter((a) => enrIds.includes(a.studentEnrollmentId));
    return { classId: c.id, className: c.name, totalRecords: recs.length, present: recs.filter((r) => r.status === 'Present').length, absent: recs.filter((r) => r.status === 'Absent').length, late: recs.filter((r) => r.status === 'Late').length, excused: recs.filter((r) => r.status === 'Excused').length, attendanceRate: attendancePct(recs) };
  }));
}
function reportGrades(classIds) {
  return ok(store.subjects.map((s) => {
    const gsIds = store.gradeSubjects.filter((gs) => gs.subjectId === s.id).map((gs) => gs.id);
    let asList = store.assessments.filter((a) => gsIds.includes(a.gradeSubjectId));
    if (classIds) asList = asList.filter((a) => classIds.includes(a.classId));
    const asIds = asList.map((a) => a.id);
    const gs = store.grades.filter((g) => asIds.includes(g.assessmentId));
    const avg = gs.length ? Math.round((gs.reduce((sum, g) => sum + g.score, 0) / gs.length) * 10) / 10 : null;
    const max = asList.length ? Math.max(...asList.map((a) => a.maxScore)) : null;
    return { subjectId: s.id, subjectName: s.name, gradesCount: gs.length, averageScore: avg, maxScore: max };
  }));
}

// ---------------------------------------------------------------- accounts
// POST /api/auth/register — Admin any role; Affairs only Student/Teacher/Parent
// and only with the matching CanCreate* flag. No public access.
function registerUser(req, b) {
  const caller = requireAuth(req);
  const role = b.role;
  if (!['Admin', 'Teacher', 'Student', 'Parent', 'Affairs', 'Accountant'].includes(role)) bad('VALIDATION', 'Role must be Admin, Teacher, Student, Parent, Affairs or Accountant.');
  if (!b.name || !b.email) bad('VALIDATION', 'Name and email are required.');
  if (caller.role === 'Affairs') {
    if (role === 'Admin' || role === 'Affairs' || role === 'Accountant') bad('FORBIDDEN', 'Only an Admin can create Admin, Affairs or Accountant accounts.', 403);
    const flag = role === 'Student' ? 'CanCreateStudentAccount' : role === 'Teacher' ? 'CanCreateTeacherAccount' : 'CanCreateParentAccount';
    requireAffairsFlag(caller, flag);
  } else if (caller.role !== 'Admin') {
    bad('FORBIDDEN', 'Only Admin or Affairs can create accounts.', 403);
  }
  const email = String(b.email).toLowerCase();
  if (store.users.some((u) => u.email === email)) bad('VALIDATION', 'An account with this email already exists.');
  const today = new Date().toISOString().slice(0, 10);

  // Validate the linked profile (and class capacity) BEFORE creating anything.
  let cls = null;
  if (role === 'Student' && b.classId) {
    cls = getByIdOr404(store.classes, b.classId, 'Class');
    const year = getByIdOr404(store.academicYears, cls.academicYearId, 'Academic year');
    if (year.status === 'Cancelled') bad('BUSINESS_RULE', 'You cannot enroll students in a cancelled academic year.');
    const count = store.enrollments.filter((e) => e.classId === cls.id && e.status === 'Active').length;
    if (count >= cls.capacity) bad('BUSINESS_RULE', 'Class ' + cls.name + ' is full (' + cls.capacity + ' students).');
  }
  if (role === 'Teacher' && b.phoneNumber && store.teachers.some((t) => t.phoneNumber === b.phoneNumber)) bad('VALIDATION', 'This phone number is already used by another teacher.');
  if (role === 'Parent' && Array.isArray(b.childIds)) b.childIds.forEach((id) => getByIdOr404(store.students, id, 'Student'));

  // Create the linked profile record first so the user can point at it.
  let linkedId = null;
  if (role === 'Student') {
    const s = { id: nextId(store.students), fullName: b.name, dateOfBirth: b.dob || '', gender: b.gender || '', address: b.address || '', phoneNumber: b.phoneNumber || '', isActive: true };
    store.students.push(s);
    linkedId = s.id;
    if (cls) store.enrollments.push({ id: nextId(store.enrollments), studentId: s.id, classId: cls.id, academicYearId: cls.academicYearId, enrollmentDate: today, status: 'Active' });
  } else if (role === 'Teacher') {
    const t = { id: nextId(store.teachers), fullName: b.name, address: b.address || '', phoneNumber: b.phoneNumber || '', hireDate: today, isActive: true };
    if (Array.isArray(b.subjects)) t.subjects = b.subjects;
    store.teachers.push(t);
    linkedId = t.id;
  } else if (role === 'Parent') {
    const p = { id: nextId(store.parents), fullName: b.name, phoneNumber: b.phoneNumber || '', email, address: b.address || '' };
    store.parents.push(p);
    linkedId = p.id;
    if (Array.isArray(b.childIds)) {
      for (const sid of b.childIds) {
        if (store.studentParents.some((x) => x.studentId === Number(sid) && x.parentId === p.id)) continue;
        store.studentParents.push({ id: nextId(store.studentParents), studentId: Number(sid), parentId: p.id, relationshipType: 'Parent', isPrimaryContact: true, canReceiveNotifications: true });
      }
    }
  }

  const tempPassword = b.password ? null : genTempPassword();
  const user = { id: nextId(store.users), email, password: b.password || tempPassword, role, fullName: b.name, linkedId, isActive: true, createdAt: today };
  store.users.push(user);
  if (role === 'Affairs') store.affairsPermissions[String(user.id)] = { ...DEFAULT_AFFAIRS_PERMISSIONS };
  save();
  const data = { id: user.id, name: user.fullName, email: user.email, role: user.role };
  if (tempPassword) data.tempPassword = tempPassword;
  return { __status: 201, ...ok(data) };
}

function listUsers(req) {
  const u = requireAuth(req);
  if (u.role === 'Admin') return ok(store.users.map((x) => ({ id: x.id, name: x.fullName, email: x.email, role: x.role, isActive: x.isActive, createdAt: x.createdAt })));
  if (u.role === 'Affairs') return ok(store.users.map((x) => ({ id: x.id, name: x.fullName, email: x.email, role: x.role, isActive: x.isActive })));
  bad('FORBIDDEN', 'Only Admin or Affairs can list users.', 403);
}

function setUserActive(req, id, active) {
  const caller = requireAuth(req);
  if (caller.role === 'Affairs') requireAffairsFlag(caller, 'CanActivateDeactivate');
  else if (caller.role !== 'Admin') bad('FORBIDDEN', 'Only Admin or Affairs can activate or deactivate accounts.', 403);
  const target = getByIdOr404(store.users, id, 'User');
  if (!active && target.id === caller.id) bad('VALIDATION', 'You cannot deactivate your own account.');
  target.isActive = active;
  save();
  return ok({ id: target.id, email: target.email, role: target.role, isActive: target.isActive });
}

function resetUserPassword(req, id) {
  const caller = requireAuth(req);
  if (caller.role === 'Affairs') requireAffairsFlag(caller, 'CanResetPassword');
  else if (caller.role !== 'Admin') bad('FORBIDDEN', 'Only Admin or Affairs can reset passwords.', 403);
  const target = getByIdOr404(store.users, id, 'User');
  const tempPassword = genTempPassword();
  target.password = tempPassword;
  save();
  return ok({ tempPassword });
}

function deleteUser(req, id) {
  const caller = requireAuth(req);
  if (caller.role === 'Affairs') requireAffairsFlag(caller, 'CanDeleteAccounts');
  else if (caller.role !== 'Admin') bad('FORBIDDEN', 'Only Admin or Affairs can delete accounts.', 403);
  const target = getByIdOr404(store.users, id, 'User');
  if (target.id === caller.id) bad('VALIDATION', 'You cannot delete your own account.');
  store.users.splice(store.users.indexOf(target), 1);
  if (store.affairsPermissions) delete store.affairsPermissions[String(target.id)];
  save();
  return ok({ deleted: true, id: target.id });
}

// ---------------------------------------------------------------- router
const routes = [];
function route(method, pattern, handler) {
  const parts = pattern.split('/').filter(Boolean);
  routes.push({ method, parts, handler });
}
function matchRoute(method, pathname) {
  const parts = pathname.split('/').filter(Boolean);
  for (const r of routes) {
    if (r.method !== method || r.parts.length !== parts.length) continue;
    const params = {};
    let okMatch = true;
    for (let i = 0; i < parts.length; i++) {
      if (r.parts[i].startsWith(':')) params[r.parts[i].slice(1)] = parts[i];
      else if (r.parts[i] !== parts[i]) { okMatch = false; break; }
    }
    if (okMatch) return { handler: r.handler, params };
  }
  return null;
}

// Public
route('GET', '/api/health', () => ok({ status: 'ok', service: 'school-management-demo-api' }));
route('POST', '/api/auth/login', (req, q, p, b) => {
  const u = store.users.find((x) => x.email === String(b.email || '').toLowerCase() && x.password === b.password);
  if (!u) bad('INVALID_CREDENTIALS', 'Wrong email or password.', 401);
  if (u.isActive === false) bad('ACCOUNT_INACTIVE', 'This account has been deactivated. Contact the school administrator.', 403);
  return ok({ token: makeToken(u), user: publicUser(u) });
});
route('GET', '/api/auth/me', (req) => ok(publicUser(requireAuth(req))));
route('POST', '/api/auth/register', (req, q, p, b) => registerUser(req, b));
route('GET', '/api/auth/users', (req) => listUsers(req));
route('DELETE', '/api/auth/users/:id', (req, q, p) => deleteUser(req, p.id));
route('POST', '/api/auth/users/:id/activate', (req, q, p) => setUserActive(req, p.id, true));
route('POST', '/api/auth/users/:id/deactivate', (req, q, p) => setUserActive(req, p.id, false));
route('POST', '/api/auth/users/:id/reset-password', (req, q, p) => resetUserPassword(req, p.id));
route('POST', '/api/auth/change-password', (req, q, p, b) => {
  const u = requireAuth(req);
  const rec = store.users.find((x) => x.email === u.email);
  if (!rec) bad('UNAUTHORIZED', 'You must log in first.', 401);
  if (rec.password !== b.currentPassword) bad('VALIDATION', 'Current password is incorrect.', 400);
  if (!b.newPassword || String(b.newPassword).length < 6) bad('VALIDATION', 'New password must be at least 6 characters.');
  rec.password = b.newPassword;
  save();
  return ok({ changed: true });
});
route('POST', '/api/auth/forgot-password', (req, q, p, b) => {
  const email = String(b.email || '').toLowerCase();
  const u = store.users.find((x) => x.email === email);
  // Generic answer for unknown emails: never leak whether the address exists.
  if (!u) return ok({ message: 'If an account with that email exists, a password reset token has been sent.' });
  const token = crypto.randomBytes(24).toString('hex');
  store.passwordResetTokens = store.passwordResetTokens.filter((t) => t.email !== email);
  store.passwordResetTokens.push({ token, email, expiresAt: Date.now() + 3600 * 1000 });
  save();
  // Demo behaviour: the token is returned directly. In production the token
  // must be emailed to the user and never returned in the response.
  return ok({ resetToken: token });
});
route('POST', '/api/auth/reset-password', (req, q, p, b) => {
  const rec = store.passwordResetTokens.find((t) => t.token === b.token);
  if (!rec || rec.expiresAt < Date.now()) bad('VALIDATION', 'Reset token is invalid or has expired.');
  const u = store.users.find((x) => x.email === rec.email);
  if (!u) bad('VALIDATION', 'Reset token is invalid or has expired.');
  if (!b.newPassword || String(b.newPassword).length < 6) bad('VALIDATION', 'New password must be at least 6 characters.');
  u.password = b.newPassword;
  store.passwordResetTokens = store.passwordResetTokens.filter((t) => t.token !== rec.token);
  save();
  return ok({ reset: true });
});
route('GET', '/api/admin/affairs-permissions/:userId', (req, q, p) => {
  const u = requireAuth(req);
  // Admins may read any user's flags; an Affairs user may read only their own
  // flags (the frontend needs them to render its menu). Writes stay Admin-only.
  if (u.role !== 'Admin' && !(u.role === 'Affairs' && u.id === Number(p.userId))) bad('FORBIDDEN', 'You can only view your own permissions.', 403);
  const target = getByIdOr404(store.users, p.userId, 'User');
  return ok(getAffairsPermissions(target.id));
});
route('PUT', '/api/admin/affairs-permissions/:userId', (req, q, p, b) => {
  requireRole(req, 'Admin');
  const target = getByIdOr404(store.users, p.userId, 'User');
  const flags = { ...DEFAULT_AFFAIRS_PERMISSIONS };
  for (const k of Object.keys(DEFAULT_AFFAIRS_PERMISSIONS)) if (b[k] !== undefined) flags[k] = !!b[k];
  if (!store.affairsPermissions) store.affairsPermissions = {};
  store.affairsPermissions[String(target.id)] = flags;
  save();
  return ok(flags);
});

// Academic years
route('GET', '/api/academic-years', (req) => { requireAuth(req); return listHandler(store.academicYears)(req, {}); });
route('GET', '/api/academic-years/:id', (req, q, p) => { requireAuth(req); return ok(getByIdOr404(store.academicYears, p.id, 'Academic year')); });
route('POST', '/api/academic-years', (req, q, p, b) => { requireRole(req, 'Admin'); return createYear(b); });
route('PUT', '/api/academic-years/:id', (req, q, p, b) => { requireRole(req, 'Admin'); return updateYear(p.id, b); });
route('DELETE', '/api/academic-years/:id', (req, q, p) => { requireRole(req, 'Admin'); return deleteHandler(store.academicYears, 'Academic year', (y) => {
  if (store.classes.some((c) => c.academicYearId === y.id) || store.enrollments.some((e) => e.academicYearId === y.id)) bad('BUSINESS_RULE', 'This year is linked to classes or students and cannot be deleted.');
  if (y.status === 'Active') bad('BUSINESS_RULE', 'The active academic year cannot be deleted.');
})(req, q, p.id); });

// Stages
route('GET', '/api/stages', (req) => { requireAuth(req); return listHandler(store.stages)(req, {}); });
route('GET', '/api/stages/:id', (req, q, p) => { requireAuth(req); return ok(getByIdOr404(store.stages, p.id, 'Stage')); });
route('POST', '/api/stages', (req, q, p, b) => { requireRole(req, 'Admin'); return createStage(b); });
route('PUT', '/api/stages/:id', (req, q, p, b) => { requireRole(req, 'Admin'); return updateStage(p.id, b); });
route('DELETE', '/api/stages/:id', (req, q, p) => { requireRole(req, 'Admin'); return deleteHandler(store.stages, 'Stage', (s) => {
  if (store.gradeLevels.some((g) => g.stageId === s.id)) bad('BUSINESS_RULE', 'This stage has grade levels and cannot be deleted.');
})(req, q, p.id); });

// Grade levels
route('GET', '/api/grade-levels', (req, q) => { requireAuth(req); return listHandler(store.gradeLevels)(req, q); });
route('GET', '/api/grade-levels/:id', (req, q, p) => { requireAuth(req); return ok(getByIdOr404(store.gradeLevels, p.id, 'Grade level')); });
route('POST', '/api/grade-levels', (req, q, p, b) => { requireRole(req, 'Admin'); return createGradeLevel(b); });
route('PUT', '/api/grade-levels/:id', (req, q, p, b) => { requireRole(req, 'Admin'); return updateGradeLevel(p.id, b); });
route('DELETE', '/api/grade-levels/:id', (req, q, p) => { requireRole(req, 'Admin'); return deleteHandler(store.gradeLevels, 'Grade level', (g) => {
  if (store.classes.some((c) => c.gradeLevelId === g.id)) bad('BUSINESS_RULE', 'This grade level has classes and cannot be deleted.');
})(req, q, p.id); });

// Subjects
route('GET', '/api/subjects', (req) => { requireAuth(req); return listHandler(store.subjects)(req, {}); });
route('GET', '/api/subjects/:id', (req, q, p) => { requireAuth(req); return ok(getByIdOr404(store.subjects, p.id, 'Subject')); });
route('POST', '/api/subjects', (req, q, p, b) => { requireRole(req, 'Admin'); return createSubject(b); });
route('PUT', '/api/subjects/:id', (req, q, p, b) => { requireRole(req, 'Admin'); return updateSubject(p.id, b); });
route('DELETE', '/api/subjects/:id', (req, q, p) => { requireRole(req, 'Admin'); return deleteHandler(store.subjects, 'Subject', (s) => {
  if (store.gradeSubjects.some((gs) => gs.subjectId === s.id)) bad('BUSINESS_RULE', 'This subject is assigned to grades and cannot be deleted.');
})(req, q, p.id); });

// Grade subjects
route('GET', '/api/grade-subjects', (req, q) => { requireAuth(req); return listHandler(store.gradeSubjects)(req, q); });
route('POST', '/api/grade-subjects', (req, q, p, b) => { requireRole(req, 'Admin'); return createGradeSubject(b); });
route('DELETE', '/api/grade-subjects/:id', (req, q, p) => { requireRole(req, 'Admin'); return deleteHandler(store.gradeSubjects, 'Grade subject', (gs) => {
  if (store.assignments.some((a) => a.gradeSubjectId === gs.id)) bad('BUSINESS_RULE', 'This grade subject has teaching assignments and cannot be deleted.');
})(req, q, p.id); });

// Students — scoped: Admin all; Affairs all (basic info, no address/phone);
// Teacher only students in assigned classes; Student only self; Parent only linked children.
route('GET', '/api/students', (req, q) => {
  const u = requireAuth(req);
  const sids = studentIdsFor(u);
  const items = sids === null ? store.students : store.students.filter((s) => sids.includes(s.id));
  const result = scopedList(items, q);
  if (u.role === 'Affairs' || u.role === 'Accountant') result.data = result.data.map(studentBasic);
  return result;
});
route('GET', '/api/students/:id', (req, q, p) => {
  const u = requireAuth(req);
  const s = getByIdOr404(store.students, p.id, 'Student');
  requireVisible(studentIdsFor(u), s.id, 'Student');
  return ok((u.role === 'Affairs' || u.role === 'Accountant') ? studentBasic(s) : s);
});
route('POST', '/api/students', (req, q, p, b) => { requireRole(req, 'Admin', 'Affairs'); return createStudent(b); });
route('PUT', '/api/students/:id', (req, q, p, b) => {
  const u = requireRole(req, 'Admin', 'Affairs');
  requireAffairsFlag(u, 'CanEditStudents');
  return updateStudent(p.id, b);
});
route('DELETE', '/api/students/:id', (req, q, p) => {
  const u = requireRole(req, 'Admin', 'Affairs');
  requireAffairsFlag(u, 'CanDeleteStudents');
  return deleteHandler(store.students, 'Student', (s) => {
  if (store.enrollments.some((e) => e.studentId === s.id)) bad('BUSINESS_RULE', 'This student has enrollments. Deactivate the student instead of deleting.');
})(req, q, p.id); });

// Parents — scoped: Admin full; Affairs id/name/email/role/status only (no
// phone/address); Teacher 403; Student only linked parents; Parent only self.
function parentVisibleIds(user) {
  if (user.role === 'Accountant') return [];
  if (user.role === 'Admin' || user.role === 'Affairs') return null;
  if (user.role === 'Teacher') bad('FORBIDDEN', 'Teachers cannot view parent records.', 403);
  if (user.role === 'Student') return store.studentParents.filter((l) => l.studentId === user.linkedId).map((l) => l.parentId);
  if (user.role === 'Parent') return [user.linkedId];
  return [];
}
route('GET', '/api/parents', (req, q) => {
  const u = requireAuth(req);
  const ids = parentVisibleIds(u);
  const items = ids === null ? store.parents : store.parents.filter((p) => ids.includes(p.id));
  const result = scopedList(items, q);
  if (u.role === 'Affairs') result.data = result.data.map(parentBasic);
  return result;
});
route('GET', '/api/parents/:id', (req, q, p) => {
  const u = requireAuth(req);
  const parent = getByIdOr404(store.parents, p.id, 'Parent');
  requireVisible(parentVisibleIds(u), parent.id, 'Parent');
  return ok(u.role === 'Affairs' ? parentBasic(parent) : parent);
});
route('POST', '/api/parents', (req, q, p, b) => { requireRole(req, 'Admin'); return createParent(b); });
route('PUT', '/api/parents/:id', (req, q, p, b) => { requireRole(req, 'Admin'); return updateParent(p.id, b); });
route('DELETE', '/api/parents/:id', (req, q, p) => { requireRole(req, 'Admin'); return deleteHandler(store.parents, 'Parent', (pr) => {
  if (store.studentParents.some((l) => l.parentId === pr.id)) bad('BUSINESS_RULE', 'This parent is linked to students and cannot be deleted.');
})(req, q, p.id); });
route('GET', '/api/student-parents', (req, q) => {
  const u = requireAuth(req);
  if (u.role === 'Accountant') return ok([]);
  let items;
  if (u.role === 'Admin' || u.role === 'Affairs') items = store.studentParents;
  else if (u.role === 'Teacher') {
    const sids = studentIdsFor(u);
    items = store.studentParents.filter((l) => sids.includes(l.studentId));
  } else if (u.role === 'Student') items = store.studentParents.filter((l) => l.studentId === u.linkedId);
  else if (u.role === 'Parent') items = store.studentParents.filter((l) => l.parentId === u.linkedId);
  else items = [];
  return scopedList(items, q);
});
route('POST', '/api/student-parents', (req, q, p, b) => { requireRole(req, 'Admin'); return linkParent(b); });
route('DELETE', '/api/student-parents/:id', (req, q, p) => { requireRole(req, 'Admin'); return deleteHandler(store.studentParents, 'Parent link')(req, q, p.id); });

// Teachers — scoped: Admin full; Affairs basic (id, name, email, subjects,
// status — no phone/address); Teacher self only; Student/Parent only teachers
// of own/linked classes (name + subjects).
function teacherVisibleIds(user) {
  if (user.role === 'Accountant') return [];
  if (user.role === 'Admin' || user.role === 'Affairs') return null;
  if (user.role === 'Teacher') return [user.linkedId];
  const cids = classIdsFor(user);
  return [...new Set(store.assignments.filter((a) => cids.includes(a.classId) && a.isActive).map((a) => a.teacherId))];
}
function teacherProjection(user, t) {
  if (user.role === 'Affairs') return teacherBasic(t);
  if (user.role === 'Student' || user.role === 'Parent') return teacherNameSubjects(t);
  return t;
}
route('GET', '/api/teachers', (req, q) => {
  const u = requireAuth(req);
  const ids = teacherVisibleIds(u);
  const items = ids === null ? store.teachers : store.teachers.filter((t) => ids.includes(t.id));
  const result = scopedList(items, q);
  result.data = result.data.map((t) => teacherProjection(u, t));
  return result;
});
route('GET', '/api/teachers/:id', (req, q, p) => {
  const u = requireAuth(req);
  const t = getByIdOr404(store.teachers, p.id, 'Teacher');
  requireVisible(teacherVisibleIds(u), t.id, 'Teacher');
  return ok(teacherProjection(u, t));
});
route('POST', '/api/teachers', (req, q, p, b) => { requireRole(req, 'Admin'); return createTeacher(b); });
route('PUT', '/api/teachers/:id', (req, q, p, b) => { requireRole(req, 'Admin'); return updateTeacher(p.id, b); });
route('DELETE', '/api/teachers/:id', (req, q, p) => { requireRole(req, 'Admin'); return deleteHandler(store.teachers, 'Teacher', (t) => {
  if (store.assignments.some((a) => a.teacherId === t.id && a.isActive)) bad('BUSINESS_RULE', 'This teacher has active assignments. Deactivate the teacher instead of deleting.');
})(req, q, p.id); });

// Classes — scoped: Admin/Affairs full list (Affairs read-only, needed for the
// create-student form); Teacher assigned classes only; Student own class;
// Parent linked children's classes.
route('GET', '/api/classes', (req, q) => {
  const u = requireAuth(req);
  const cids = classIdsFor(u);
  const items = cids === null ? store.classes : store.classes.filter((c) => cids.includes(c.id));
  return scopedList(items, q);
});
route('GET', '/api/classes/:id', (req, q, p) => {
  const u = requireAuth(req);
  const c = getByIdOr404(store.classes, p.id, 'Class');
  requireVisible(classIdsFor(u), c.id, 'Class');
  return ok(c);
});
route('POST', '/api/classes', (req, q, p, b) => { requireRole(req, 'Admin'); return createClass(b); });
route('PUT', '/api/classes/:id', (req, q, p, b) => { requireRole(req, 'Admin'); return updateClass(p.id, b); });
route('DELETE', '/api/classes/:id', (req, q, p) => { requireRole(req, 'Admin'); return deleteHandler(store.classes, 'Class', (c) => {
  if (store.enrollments.some((e) => e.classId === c.id)) bad('BUSINESS_RULE', 'This class has enrollments and cannot be deleted.');
})(req, q, p.id); });

// Enrollments — scoped like students (Admin/Affairs all; Teacher assigned
// classes; Student own; Parent linked children).
route('GET', '/api/enrollments', (req, q) => {
  const u = requireAuth(req);
  if (u.role === 'Accountant') return ok([]);
  const eids = enrollmentIdsFor(u);
  const items = eids === null ? store.enrollments : store.enrollments.filter((e) => eids.includes(e.id));
  return scopedList(items, q);
});
route('POST', '/api/enrollments', (req, q, p, b) => { requireRole(req, 'Admin', 'Affairs'); return createEnrollment(b); });
route('POST', '/api/enrollments/:id/transfer', (req, q, p, b) => { requireRole(req, 'Admin'); return transferEnrollment(p.id, b); });
route('DELETE', '/api/enrollments/:id', (req, q, p) => { requireRole(req, 'Admin'); return deleteHandler(store.enrollments, 'Enrollment', (e) => {
  if (store.attendance.some((a) => a.studentEnrollmentId === e.id) || store.grades.some((g) => g.studentEnrollmentId === e.id)) bad('BUSINESS_RULE', 'This enrollment has attendance or grades history and cannot be deleted.');
})(req, q, p.id); });

// Assignments — scoped: Admin all; Affairs 403 (teaching assignments are
// off-limits for Affairs); Teacher own; Student/Parent own classes.
route('GET', '/api/assignments', (req, q) => {
  const u = requireAuth(req);
  if (u.role === 'Accountant') return ok([]);
  if (u.role === 'Affairs') bad('FORBIDDEN', 'Student Affairs cannot view teaching assignments.', 403);
  let items;
  if (u.role === 'Admin') items = store.assignments;
  else if (u.role === 'Teacher') items = store.assignments.filter((a) => a.teacherId === u.linkedId);
  else {
    const cids = classIdsFor(u);
    items = store.assignments.filter((a) => cids.includes(a.classId));
  }
  return scopedList(items, q);
});
route('POST', '/api/assignments', (req, q, p, b) => { requireRole(req, 'Admin'); return createAssignment(b); });
route('PUT', '/api/assignments/:id', (req, q, p, b) => { requireRole(req, 'Admin'); return updateAssignment(p.id, b); });
route('DELETE', '/api/assignments/:id', (req, q, p) => { requireRole(req, 'Admin'); return deleteHandler(store.assignments, 'Assignment')(req, q, p.id); });

// Attendance — scoped: Admin all; Teacher assigned classes; Student own;
// Parent linked children; Affairs 403 (attendance is not an Affairs task).
route('GET', '/api/attendance', (req, q) => {
  const u = requireAuth(req);
  if (u.role === 'Accountant') return ok([]);
  if (u.role === 'Affairs') bad('FORBIDDEN', 'Student Affairs cannot view attendance records.', 403);
  const eids = enrollmentIdsFor(u);
  const items = eids === null ? store.attendance : store.attendance.filter((a) => eids.includes(a.studentEnrollmentId));
  return scopedList(items, q);
});
route('POST', '/api/attendance', (req, q, p, b) => { requireRole(req, 'Admin', 'Teacher'); return createAttendance(req, b); });
route('PUT', '/api/attendance/:id', (req, q, p, b) => { requireRole(req, 'Admin', 'Teacher'); return updateAttendance(req, p.id, b); });

// Assessments & grades — assessments scoped by visible classes (Admin/Affairs
// all; Teacher assigned; Student/Parent own classes); grades scoped like
// students; Affairs may list grades only when CanAddGrades is granted.
route('GET', '/api/assessments', (req, q) => {
  const u = requireAuth(req);
  if (u.role === 'Accountant') return ok([]);
  const cids = classIdsFor(u);
  const items = cids === null ? store.assessments : store.assessments.filter((a) => cids.includes(a.classId));
  return scopedList(items, q);
});
route('POST', '/api/assessments', (req, q, p, b) => { requireRole(req, 'Admin', 'Teacher'); return createAssessment(req, b); });
route('GET', '/api/grades', (req, q) => {
  const u = requireAuth(req);
  if (u.role === 'Accountant') return ok([]);
  if (u.role === 'Affairs') requireAffairsFlag(u, 'CanAddGrades');
  const eids = enrollmentIdsFor(u);
  const items = eids === null ? store.grades : store.grades.filter((g) => eids.includes(g.studentEnrollmentId));
  return scopedList(items, q);
});
route('POST', '/api/grades', (req, q, p, b) => {
  const u = requireRole(req, 'Admin', 'Teacher', 'Affairs');
  requireAffairsFlag(u, 'CanAddGrades');
  return createGrade(req, b);
});

// Timetable — scoped: Admin all; Teacher own entries; Student own class;
// Parent linked children's classes; Affairs 403.
route('GET', '/api/timetable', (req, q) => {
  const u = requireAuth(req);
  if (u.role === 'Accountant') return ok([]);
  if (u.role === 'Affairs') bad('FORBIDDEN', 'Student Affairs cannot view the timetable.', 403);
  let items;
  if (u.role === 'Admin') items = store.timetable;
  else if (u.role === 'Teacher') items = store.timetable.filter((t) => t.teacherId === u.linkedId);
  else {
    const cids = classIdsFor(u);
    items = store.timetable.filter((t) => cids.includes(t.classId));
  }
  return scopedList(items, q);
});
route('POST', '/api/timetable', (req, q, p, b) => { requireRole(req, 'Admin'); return createTimetable(b); });
route('PUT', '/api/timetable/:id', (req, q, p, b) => { requireRole(req, 'Admin'); return updateTimetable(p.id, b); });
route('DELETE', '/api/timetable/:id', (req, q, p) => { requireRole(req, 'Admin'); return deleteHandler(store.timetable, 'Timetable entry')(req, q, p.id); });

// Announcements
route('GET', '/api/announcements', (req) => { const u = requireAuth(req); return ok(visibleAnnouncements(u)); });
route('POST', '/api/announcements', (req, q, p, b) => { requireRole(req, 'Admin'); return createAnnouncement(b); });
route('PUT', '/api/announcements/:id', (req, q, p, b) => { requireRole(req, 'Admin'); return updateAnnouncement(p.id, b); });
route('DELETE', '/api/announcements/:id', (req, q, p) => { requireRole(req, 'Admin'); return deleteHandler(store.announcements, 'Announcement')(req, q, p.id); });

// Fees & payments — Admin/Accountant manage; Parent own children read-only;
// Student own read-only; Teacher/Affairs 403.
function scopedFees(user) {
  let items = (store.fees || []).map(enrichFee);
  if (user.role === 'Parent') { const kids = parentChildIds(user); items = items.filter((f) => kids.includes(f.studentId)); }
  else if (user.role === 'Student') items = items.filter((f) => f.studentId === user.linkedId);
  else if (user.role !== 'Admin' && user.role !== 'Accountant') bad('FORBIDDEN', 'Your role (' + user.role + ') cannot view school fees.', 403);
  return items;
}
route('GET', '/api/fees', (req, q) => {
  const u = requireAuth(req);
  let items = scopedFees(u);
  if (q.studentId) items = items.filter((f) => f.studentId === Number(q.studentId));
  if (q.status) items = items.filter((f) => f.status === q.status);
  if (q.classId) items = items.filter((f) => f.classId === Number(q.classId));
  if (q.academicYearId) items = items.filter((f) => f.academicYearId === Number(q.academicYearId));
  return ok(items.sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)) || a.id - b.id));
});
route('GET', '/api/fees/:id', (req, q, p) => {
  const u = requireAuth(req);
  const fee = scopedFees(u).find((f) => f.id === Number(p.id));
  if (!fee) bad('NOT_FOUND', 'Fee not found.', 404);
  return ok(fee);
});
route('POST', '/api/fees', (req, q, p, b) => { requireRole(req, 'Admin', 'Accountant'); return createFee(b); });
route('PUT', '/api/fees/:id', (req, q, p, b) => { requireRole(req, 'Admin', 'Accountant'); return updateFee(p.id, b); });
route('DELETE', '/api/fees/:id', (req, q, p) => { requireRole(req, 'Admin', 'Accountant'); return deleteHandler(store.fees, 'Fee', (f) => {
  if ((store.payments || []).some((x) => x.feeId === f.id)) bad('BUSINESS_RULE', 'This fee has payments recorded. Deactivate it instead of deleting.');
})(req, q, p.id); });
route('GET', '/api/payments', (req, q) => {
  const u = requireAuth(req);
  let items = (store.payments || []).map(enrichPayment);
  if (u.role === 'Parent') { const kids = parentChildIds(u); items = items.filter((x) => kids.includes(x.studentId)); }
  else if (u.role === 'Student') items = items.filter((x) => x.studentId === u.linkedId);
  else if (u.role !== 'Admin' && u.role !== 'Accountant') bad('FORBIDDEN', 'Your role (' + u.role + ') cannot view payments.', 403);
  if (q.feeId) items = items.filter((x) => x.feeId === Number(q.feeId));
  if (q.studentId) items = items.filter((x) => x.studentId === Number(q.studentId));
  return ok(items.sort((a, b) => String(b.paymentDate).localeCompare(String(a.paymentDate)) || b.id - a.id));
});
route('POST', '/api/payments', (req, q, p, b) => { requireRole(req, 'Admin', 'Accountant'); return createPayment(b); });

// Notifications — Parent/Student own inbox; Admin all.
function scopedNotifications(user) {
  let items = (store.notifications || []).slice();
  if (user.role === 'Parent') items = items.filter((n) => n.parentId === user.linkedId);
  else if (user.role === 'Student') items = items.filter((n) => n.studentId === user.linkedId);
  else if (user.role !== 'Admin') bad('FORBIDDEN', 'Your role (' + user.role + ') has no notifications inbox.', 403);
  return items.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || b.id - a.id);
}
route('GET', '/api/notifications', (req) => ok(scopedNotifications(requireAuth(req))));
route('POST', '/api/notifications/read-all', (req) => {
  const u = requireAuth(req);
  let updated = 0;
  scopedNotifications(u).forEach((n) => { if (!n.isRead) { n.isRead = true; updated++; } });
  save();
  return ok({ updated, unreadCount: 0 });
});
route('PUT', '/api/notifications/:id/read', (req, q, p) => {
  const u = requireAuth(req);
  const n = getByIdOr404(store.notifications || [], p.id, 'Notification');
  const mine = u.role === 'Admin' || (u.role === 'Parent' && n.parentId === u.linkedId) || (u.role === 'Student' && n.studentId === u.linkedId);
  if (!mine) bad('FORBIDDEN', 'This notification does not belong to you.', 403);
  n.isRead = true; save();
  return ok(n);
});

// Dashboards & reports
route('GET', '/api/dashboards/admin', (req) => { requireRole(req, 'Admin'); return dashboardAdmin(); });
route('GET', '/api/dashboards/accountant', (req) => { requireRole(req, 'Accountant', 'Admin'); return dashboardAccountant(); });
route('GET', '/api/dashboards/teacher', (req) => { const u = requireRole(req, 'Teacher', 'Admin'); return dashboardTeacher(u); });
route('GET', '/api/dashboards/student', (req) => { const u = requireRole(req, 'Student', 'Admin'); return dashboardStudent(u); });
route('GET', '/api/dashboards/parent', (req) => { const u = requireRole(req, 'Parent', 'Admin'); return dashboardParent(u); });
route('GET', '/api/dashboards/affairs', (req) => { requireRole(req, 'Affairs', 'Admin'); return dashboardAffairs(); });
route('GET', '/api/reports/attendance', (req) => {
  const u = requireRole(req, 'Admin', 'Teacher');
  return reportAttendance(u.role === 'Teacher' ? teacherClassIds(u) : null);
});
route('GET', '/api/reports/grades', (req) => {
  const u = requireRole(req, 'Admin', 'Teacher');
  return reportGrades(u.role === 'Teacher' ? teacherClassIds(u) : null);
});
route('GET', '/api/reports/fees', (req) => { requireRole(req, 'Admin', 'Accountant'); return reportFees(); });
route('GET', '/api/reports/students', (req) => { requireRole(req, 'Admin', 'Teacher', 'Accountant'); return reportStudents(); });
route('GET', '/api/reports/results', (req, q) => {
  const u = requireRole(req, 'Admin', 'Teacher', 'Student', 'Parent');
  const sid = Number(q.studentId);
  if (!sid) bad('VALIDATION', 'studentId is required, e.g. /api/reports/results?studentId=1.');
  getByIdOr404(store.students, sid, 'Student');
  if (u.role === 'Student' && sid !== u.linkedId) bad('FORBIDDEN', 'You can only see your own results.', 403);
  if (u.role === 'Parent' && !parentChildIds(u).includes(sid)) bad('FORBIDDEN', 'You can only see results for your own children.', 403);
  if (u.role === 'Teacher') {
    const sids = studentIdsFor(u);
    if (sids !== null && !sids.includes(sid)) bad('FORBIDDEN', 'You can only see results for students in your assigned classes.', 403);
  }
  return ok(resultsFor(sid));
});

// ---------------------------------------------------------------- server
const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { send(res, 204, {}); return; }
  try {
    const url = new URL(req.url, 'http://localhost');
    const matched = matchRoute(req.method, url.pathname);
    if (!matched) { send(res, 404, fail('NOT_FOUND', 'Route not found: ' + req.method + ' ' + url.pathname)); return; }
    const body = (req.method === 'POST' || req.method === 'PUT') ? await readBody(req) : {};
    const result = matched.handler(req, Object.fromEntries(url.searchParams.entries()), matched.params, body);
    // Handlers may set __status (e.g. 201 on create); default is 200.
    const status = result && result.__status ? result.__status : 200;
    if (result && result.__status) delete result.__status;
    send(res, status, result);
  } catch (e) {
    if (e instanceof ApiError) send(res, e.status, fail(e.code, e.message));
    else { console.error(e); send(res, 500, fail('SERVER_ERROR', 'Unexpected server error.')); }
  }
});

server.listen(PORT, () => {
  console.log('School Management demo API running at http://localhost:' + PORT + '/api');
  console.log('Demo login: admin@school.local / Admin123!');
});
