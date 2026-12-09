// School Management System — frontend SPA (vanilla JS, no build step).
// All data comes from the API (api.js) or the built-in demo store. Nothing is
// hardcoded into the pages: every table, card and dashboard reads live data.
(function () {
  'use strict';

  var $ = function (sel) { return document.querySelector(sel); };
  var contentEl = $('#page-content');
  var state = { user: null, page: 'dashboard', cache: {} };

  // ---------------------------------------------------------------- helpers
  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function toast(msg, kind) {
    var root = $('#toast-root');
    root.innerHTML = '<div class="toast ' + (kind || '') + '">' + esc(msg) + '</div>';
    setTimeout(function () { root.innerHTML = ''; }, 3500);
  }
  function showError(msg) {
    contentEl.innerHTML = '<div class="error-box"><b>Something went wrong.</b><br>' + esc(msg) + '</div>' +
      '<button class="btn secondary" onclick="location.reload()">Try again</button>';
  }
  function loadingHtml() { return '<div class="loading">Loading…</div>'; }
  function badge(text, kind) { return '<span class="badge ' + (kind || 'gray') + '">' + esc(text) + '</span>'; }
  function statusBadge(active) { return active ? badge('Active', 'green') : badge('Inactive', 'gray'); }
  function yearStatusBadge(s) {
    return { Active: badge('Active', 'green'), Planned: badge('Planned', 'blue'), Completed: badge('Completed', 'gray'), Cancelled: badge('Cancelled', 'red') }[s] || badge(s, 'gray');
  }
  function attBadge(s) {
    return { Present: badge('Present', 'green'), Absent: badge('Absent', 'red'), Late: badge('Late', 'amber'), Excused: badge('Excused', 'violet') }[s] || badge(s, 'gray');
  }
  function todayISO() { return new Date().toISOString().slice(0, 10); }
  function dayName(dateStr) {
    return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(dateStr + 'T12:00:00').getDay()];
  }
  function searchBox(id, placeholder) {
    return '<input id="' + id + '" class="search" type="search" placeholder="' + esc(placeholder || 'Search…') + '">';
  }
  function filterRows(inputId, tableId) {
    var input = document.getElementById(inputId);
    if (!input) return;
    input.addEventListener('input', function () {
      var q = input.value.toLowerCase();
      document.querySelectorAll('#' + tableId + ' tbody tr').forEach(function (tr) {
        tr.style.display = tr.textContent.toLowerCase().includes(q) ? '' : 'none';
      });
    });
  }
  function confirmDlg(msg) { return window.confirm(msg); }

  // ---------------------------------------------------------------- modal
  function openModal(title, bodyHtml, onSubmit, submitLabel) {
    var root = $('#modal-root');
    root.innerHTML =
      '<div class="modal-backdrop" id="modal-backdrop">' +
      '<div class="modal"><h2>' + esc(title) + '</h2>' +
      '<form id="modal-form">' + bodyHtml +
      '<div class="actions"><button type="button" class="btn secondary" id="modal-cancel">Cancel</button>' +
      '<button type="submit" class="btn">' + esc(submitLabel || 'Save') + '</button></div>' +
      '</form></div></div>';
    $('#modal-cancel').onclick = closeModal;
    $('#modal-backdrop').addEventListener('click', function (e) { if (e.target.id === 'modal-backdrop') closeModal(); });
    $('#modal-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(e.target);
      var data = {};
      fd.forEach(function (v, k) { data[k] = v; });
      onSubmit(data, e.target);
    });
  }
  function closeModal() { $('#modal-root').innerHTML = ''; }
  function field(label, name, value, type, required, extra) {
    return '<div class="field"><label>' + esc(label) + '</label>' +
      '<input name="' + name + '" type="' + (type || 'text') + '" value="' + esc(value === undefined ? '' : value) + '"' +
      (required ? ' required' : '') + ' ' + (extra || '') + '></div>';
  }
  function selectField(label, name, options, selected, required) {
    var opts = options.map(function (o) {
      return '<option value="' + esc(o.value) + '"' + (String(o.value) === String(selected) ? ' selected' : '') + '>' + esc(o.label) + '</option>';
    }).join('');
    return '<div class="field"><label>' + esc(label) + '</label><select name="' + name + '"' + (required ? ' required' : '') + '>' + opts + '</select></div>';
  }
  function checkboxField(label, name, checked) {
    return '<div class="field"><label><input type="checkbox" name="' + name + '" value="true"' + (checked ? ' checked' : '') + ' style="width:auto"> ' + esc(label) + '</label></div>';
  }
  function boolVal(data, name, fallback) {
    if (data[name] === undefined) return fallback;
    return data[name] === 'true' || data[name] === true;
  }

  // ---------------------------------------------------------------- data cache
  async function loadAll() {
    // One parallel load of the lookup tables every page needs.
    var c = state.cache;
    var results = await Promise.all([
      api.listAcademicYears(), api.listStages(), api.listGradeLevels(), api.listSubjects(),
      api.listGradeSubjects(), api.listStudents(), api.listParents(), api.listStudentParents(),
      api.listTeachers(), api.listClasses(), api.listEnrollments(), api.listAssignments(),
      api.listAnnouncements(),
    ]);
    c.years = results[0]; c.stages = results[1]; c.grades = results[2]; c.subjects = results[3];
    c.gradeSubjects = results[4]; c.students = results[5]; c.parents = results[6];
    c.studentParents = results[7]; c.teachers = results[8]; c.classes = results[9];
    c.enrollments = results[10]; c.assignments = results[11]; c.announcements = results[12];
    c.activeYear = c.years.find(function (y) { return y.status === 'Active'; }) || c.years[0];
    return c;
  }
  function byId(list, id) { return (list || []).find(function (x) { return x.id === Number(id); }); }
  function nameOf(list, id) { var x = byId(list, id); return x ? (x.fullName || x.name) : '—'; }
  function gradeSubjectLabel(gs) {
    if (!gs) return '—';
    return nameOf(state.cache.subjects, gs.subjectId) + ' · ' + nameOf(state.cache.grades, gs.gradeLevelId);
  }

  // ---------------------------------------------------------------- navigation
  var NAV = [
    { group: 'Main', items: [
      { id: 'dashboard', title: 'Dashboard', icon: '▦', roles: ['Admin', 'Teacher', 'Student', 'Parent', 'Affairs'] },
      { id: 'announcements', title: 'Announcements', icon: '✉', roles: ['Admin', 'Teacher', 'Student', 'Parent', 'Affairs'] },
      { id: 'reports', title: 'Reports', icon: '▤', roles: ['Admin', 'Teacher'] },
    ] },
    { group: 'School setup', items: [
      { id: 'academic-years', title: 'Academic Years', icon: '◷', roles: ['Admin'] },
      { id: 'stages', title: 'Stages & Grades', icon: '▤', roles: ['Admin'] },
      { id: 'subjects', title: 'Subjects', icon: '✎', roles: ['Admin'] },
    ] },
    { group: 'People', items: [
      { id: 'students', title: 'Students', icon: '◉', roles: ['Admin', 'Teacher', 'Affairs'] },
      { id: 'parents', title: 'Parents', icon: '♥', roles: ['Admin'] },
      { id: 'teachers', title: 'Teachers', icon: '✦', roles: ['Admin'] },
    ] },
    { group: 'Academic', items: [
      { id: 'classes', title: 'Classes', icon: '▣', roles: ['Admin'] },
      { id: 'enrollments', title: 'Enrollments', icon: '⇄', roles: ['Admin', 'Affairs'] },
      { id: 'assignments', title: 'Teaching Assignments', icon: '⚑', roles: ['Admin'] },
      { id: 'timetable', title: 'Timetable', icon: '▦', roles: ['Admin', 'Teacher', 'Student', 'Parent'] },
    ] },
    { group: 'Performance', items: [
      { id: 'attendance', title: 'Attendance', icon: '✓', roles: ['Admin', 'Teacher'] },
      { id: 'grades', title: 'Exams & Grades', icon: '★', roles: ['Admin', 'Teacher'] },
    ] },
  ];
  var PAGE_TITLES = {};
  NAV.forEach(function (g) { g.items.forEach(function (it) { PAGE_TITLES[it.id] = it.title; }); });

  function renderNav() {
    var role = state.user.role;
    var html = '';
    NAV.forEach(function (g) {
      var items = g.items.filter(function (it) { return it.roles.includes(role); });
      if (!items.length) return;
      html += '<div class="nav-group">' + esc(g.group) + '</div>';
      items.forEach(function (it) {
        html += '<button class="nav-item' + (state.page === it.id ? ' active' : '') + '" data-page="' + it.id + '">' +
          '<span class="ico">' + it.icon + '</span>' + esc(it.title) + '</button>';
      });
    });
    $('#sidebar-nav').innerHTML = html;
    document.querySelectorAll('.nav-item').forEach(function (btn) {
      btn.addEventListener('click', function () { go(btn.dataset.page); });
    });
  }

  function updateModeBadge() {
    var b = $('#mode-badge');
    if (api.mode === 'live') {
      b.textContent = 'LIVE API — connected to backend';
      b.className = 'mode-badge live';
    } else {
      b.textContent = 'DEMO MODE — data saved in your browser';
      b.className = 'mode-badge demo';
    }
  }

  function go(page) {
    state.page = page;
    $('#page-title').textContent = PAGE_TITLES[page] || page;
    renderNav();
    updateModeBadge();
    renderPage(page);
  }

  // ---------------------------------------------------------------- login
  function showLogin() {
    $('#login-screen').classList.remove('hidden');
    $('#app-screen').classList.add('hidden');
    $('#api-base-input').value = api.baseUrl;
    var list = $('#demo-accounts-list');
    list.innerHTML = DemoStore.demoAccounts.map(function (a) {
      return '<div class="acct"><span><b>' + esc(a.role) + '</b><br><code>' + esc(a.email) + ' / ' + esc(a.password) + '</code></span>' +
        '<button type="button" class="btn small secondary" data-email="' + esc(a.email) + '" data-pass="' + esc(a.password) + '">Log in</button></div>';
    }).join('');
    list.querySelectorAll('button').forEach(function (btn) {
      btn.addEventListener('click', function () { doLogin(btn.dataset.email, btn.dataset.pass); });
    });
  }
  function enterApp(user) {
    state.user = user;
    $('#login-screen').classList.add('hidden');
    $('#app-screen').classList.remove('hidden');
    $('#user-name').textContent = user.fullName;
    $('#user-role').textContent = user.role + ' · ' + user.email;
    go('dashboard');
  }
  async function doLogin(email, password) {
    var errEl = $('#login-error');
    errEl.classList.add('hidden');
    var btn = $('#login-btn');
    btn.disabled = true; btn.textContent = 'Logging in…';
    try {
      api.setBaseUrl($('#api-base-input').value.trim() || api.baseUrl);
      var user = await api.login(email, password);
      enterApp(user);
      toast('Welcome, ' + user.fullName + '!', 'success');
    } catch (e) {
      errEl.textContent = e.message || 'Login failed. Check your email and password.';
      errEl.classList.remove('hidden');
    } finally {
      btn.disabled = false; btn.textContent = 'Log in';
    }
  }
  function logout() {
    api.logout();
    state.user = null; state.cache = {};
    showLogin();
  }

  // ---------------------------------------------------------------- dashboards
  async function renderDashboard() {
    contentEl.innerHTML = loadingHtml();
    try {
      await loadAll();
      var role = state.user.role;
      if (role === 'Admin') {
        var d = await api.dashboard('admin');
        contentEl.innerHTML =
          '<div class="stat-grid">' +
          statCard('Total Students', d.totalStudents, 'Active students in the school') +
          statCard('Total Teachers', d.totalTeachers, 'Active teachers') +
          statCard('Active Classes', d.activeClasses, 'Classes this year') +
          statCard('Current Academic Year', esc(d.currentAcademicYear || '—'), 'Attendance rate: ' + (d.attendanceRate === null ? '—' : d.attendanceRate + '%')) +
          '</div>' +
          '<div class="grid-2"><div class="card"><h2>Attendance overview</h2>' +
          '<p class="muted">Overall attendance rate across all classes this week</p>' +
          '<div style="font-size:34px;font-weight:700;margin:10px 0">' + (d.attendanceRate === null ? '—' : d.attendanceRate + '%') + '</div>' +
          '<div class="progress"><div style="width:' + (d.attendanceRate || 0) + '%"></div></div></div>' +
          '<div class="card"><h2>Recent activities</h2>' +
          (d.recentActivities && d.recentActivities.length
            ? d.recentActivities.map(function (a) { return '<div class="list-row"><span>' + esc(a.text) + '</span><span class="muted small">' + esc(a.date) + '</span></div>'; }).join('')
            : '<p class="muted">No recent activities.</p>') +
          '</div></div>' +
          '<div class="card"><h2>Quick actions</h2>' +
          '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
          '<button class="btn" onclick="window.__go(\'students\')">Add student</button>' +
          '<button class="btn secondary" onclick="window.__go(\'enrollments\')">Enroll student</button>' +
          '<button class="btn secondary" onclick="window.__go(\'attendance\')">Take attendance</button>' +
          '<button class="btn secondary" onclick="window.__go(\'reports\')">View reports</button>' +
          '</div></div>';
      } else if (role === 'Teacher') {
        var t = await api.dashboard('teacher');
        contentEl.innerHTML =
          '<div class="stat-grid">' +
          statCard('My Classes', t.myClasses.length, 'Classes assigned to you') +
          statCard('My Subjects', t.mySubjects.length, t.mySubjects.map(function (s) { return esc(s.name); }).join(', ') || '—') +
          statCard('Lessons Today', t.todaysSchedule.length, dayName(todayISO())) +
          statCard('Attendance Tasks', t.attendanceTasks.filter(function (x) { return !x.recorded; }).length + ' pending', t.attendanceTasks.length + ' classes today') +
          '</div>' +
          '<div class="grid-2"><div class="card"><h2>Today\'s schedule</h2>' +
          (t.todaysSchedule.length ? t.todaysSchedule.map(function (e) {
            return '<div class="list-row"><span><b>' + esc(e.startTime + ' – ' + e.endTime) + '</b> · ' + esc(gradeSubjectLabelFromCache(e.gradeSubjectId)) + ' · Class ' + esc(nameOf(state.cache.classes, e.classId)) + '</span><span class="muted small">' + esc(e.room || '') + '</span></div>';
          }).join('') : '<p class="muted">No lessons today.</p>') +
          '</div><div class="card"><h2>Attendance tasks</h2>' +
          (t.attendanceTasks.length ? t.attendanceTasks.map(function (a) {
            return '<div class="list-row"><span>Class ' + esc(a.className) + ' · ' + esc(a.date) + '</span>' + (a.recorded ? badge('Recorded', 'green') : badge('Pending', 'amber')) + '</div>';
          }).join('') : '<p class="muted">No classes today.</p>') +
          '<div style="margin-top:14px"><button class="btn" onclick="window.__go(\'attendance\')">Take attendance</button></div></div></div>' +
          '<div class="card"><h2>My classes</h2>' +
          (t.myClasses.length ? t.myClasses.map(function (c) { return '<span class="chip">Class ' + esc(c.name) + ' · ' + esc(nameOf(state.cache.grades, c.gradeLevelId)) + '</span>'; }).join('') : '<p class="muted">No classes assigned yet.</p>') +
          '</div>';
      } else if (role === 'Student') {
        var s = await api.dashboard('student');
        contentEl.innerHTML =
          '<div class="grid-2"><div class="card"><h2>My profile</h2>' +
          '<p><b>' + esc(s.student.fullName) + '</b></p>' +
          '<p class="muted">Born ' + esc(s.student.dateOfBirth) + ' · ' + esc(s.student.gender) + '</p>' +
          '<p class="muted">' + esc(s.student.address || '') + '</p>' +
          '<p style="margin-top:10px">Class: <b>' + esc(s.myClass ? s.myClass.name : 'Not enrolled') + '</b></p>' +
          '<p>Attendance rate: <b>' + (s.attendanceRate === null ? '—' : s.attendanceRate + '%') + '</b></p></div>' +
          '<div class="card"><h2>My subjects</h2>' +
          (s.mySubjects.length ? s.mySubjects.map(function (x) { return '<span class="chip">' + esc(x.name) + '</span>'; }).join('') : '<p class="muted">No subjects yet.</p>') +
          '</div></div>' +
          '<div class="grid-2"><div class="card"><h2>My grades</h2>' +
          (s.myGrades.length ? '<div class="table-wrap"><table><thead><tr><th>Assessment</th><th>Score</th></tr></thead><tbody>' +
            s.myGrades.map(function (g) { return '<tr><td>' + esc(g.assessment ? g.assessment.name : '—') + '</td><td><b>' + esc(g.score) + '</b> / ' + esc(g.assessment ? g.assessment.maxScore : '—') + '</td></tr>'; }).join('') + '</tbody></table></div>'
            : '<p class="muted">No grades yet.</p>') +
          '</div><div class="card"><h2>My timetable</h2>' + timetableHtml(s.myTimetable) + '</div></div>';
      } else if (role === 'Parent') {
        var p = await api.dashboard('parent');
        contentEl.innerHTML = '<div class="card"><h2>My children</h2><p class="muted">You only see your own children. The backend checks this on every request.</p></div>' +
          (p.children.length ? p.children.map(function (ch) {
            return '<div class="card"><h2>' + esc(ch.student.fullName) + ' <span class="muted small">(' + esc(ch.relationshipType) + ')</span></h2>' +
              '<p>Class: <b>' + esc(ch.myClass ? ch.myClass.name : 'Not enrolled') + '</b> · Attendance rate: <b>' + (ch.attendanceRate === null ? '—' : ch.attendanceRate + '%') + '</b></p>' +
              '<h3 style="margin-top:14px">Grades</h3>' +
              (ch.grades.length ? '<div class="table-wrap"><table><thead><tr><th>Assessment</th><th>Score</th></tr></thead><tbody>' +
                ch.grades.map(function (g) { return '<tr><td>' + esc(g.assessment ? g.assessment.name : '—') + '</td><td><b>' + esc(g.score) + '</b> / ' + esc(g.assessment ? g.assessment.maxScore : '—') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="muted">No grades yet.</p>') +
              '<h3 style="margin-top:14px">Timetable</h3>' + timetableHtml(ch.timetable) +
              '</div>';
          }).join('') : '<p class="muted">No children linked to your account.</p>') +
          '<div class="card"><h2>Announcements for you</h2>' + announcementsHtml(state.cache.announcements) + '</div>';
      } else if (role === 'Affairs') {
        var f = await api.dashboard('affairs');
        contentEl.innerHTML =
          '<div class="stat-grid">' +
          statCard('Total Students', f.totalStudents, 'Active students in the school') +
          statCard('Active Enrollments', f.activeEnrollments, 'Students placed in a class') +
          statCard('Students Without a Class', f.unenrolledStudents, 'Active students not enrolled yet') +
          '</div>' +
          '<div class="grid-2"><div class="card"><h2>Recent enrollments</h2>' +
          (f.recentEnrollments && f.recentEnrollments.length
            ? f.recentEnrollments.map(function (a) { return '<div class="list-row"><span>' + esc(a.text) + '</span><span class="muted small">' + esc(a.date) + '</span></div>'; }).join('')
            : '<p class="muted">No enrollments yet.</p>') +
          '</div><div class="card"><h2>Quick actions</h2>' +
          '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
          '<button class="btn" onclick="window.__go(\'students\')">Add student</button>' +
          '<button class="btn secondary" onclick="window.__go(\'enrollments\')">Enroll student</button>' +
          '</div><p class="muted" style="margin-top:10px">You see student data only. Accounts are created by the Admin.</p></div></div>';
      }
    } catch (e) { showError(e.message); }
  }
  function statCard(label, value, sub) {
    return '<div class="stat-card"><div class="label">' + esc(label) + '</div><div class="value">' + value + '</div><div class="sub">' + esc(sub || '') + '</div></div>';
  }
  function gradeSubjectLabelFromCache(gsId) {
    var gs = byId(state.cache.gradeSubjects, gsId);
    return gradeSubjectLabel(gs);
  }
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'];
  function timetableHtml(entries) {
    if (!entries || !entries.length) return '<p class="muted">No timetable entries.</p>';
    var html = '<div class="tt-grid">';
    DAYS.forEach(function (day) {
      var dayEntries = entries.filter(function (e) { return e.dayOfWeek === day; }).sort(function (a, b) { return a.startTime.localeCompare(b.startTime); });
      html += '<div class="tt-day"><h4>' + day + '</h4>' +
        (dayEntries.length ? dayEntries.map(function (e) {
          return '<div class="tt-entry"><b>' + esc(e.startTime + ' – ' + e.endTime) + '</b><br>' + esc(gradeSubjectLabelFromCache(e.gradeSubjectId)) + '<br><span class="muted">' + esc(nameOf(state.cache.teachers, e.teacherId)) + ' · ' + esc(e.room || '') + '</span></div>';
        }).join('') : '<p class="muted small">—</p>') + '</div>';
    });
    return html + '</div>';
  }
  function announcementsHtml(list) {
    if (!list || !list.length) return '<p class="muted">No announcements.</p>';
    return list.map(function (a) {
      return '<div class="announce"><h4>' + esc(a.title) + '</h4><p>' + esc(a.body) + '</p><div class="meta">' + esc(a.createdAt) + ' · For: ' + esc(a.targetRole) + '</div></div>';
    }).join('');
  }

  // ---------------------------------------------------------------- page: academic years
  async function renderAcademicYears() {
    contentEl.innerHTML = loadingHtml();
    try {
      var years = await api.listAcademicYears();
      state.cache.years = years;
      contentEl.innerHTML =
        '<div class="toolbar">' + searchBox('q', 'Search years…') + '<span class="spacer"></span>' +
        '<button class="btn" id="add-year">+ New academic year</button></div>' +
        '<div class="card"><div class="table-wrap"><table id="tbl"><thead><tr><th>Name</th><th>Start</th><th>End</th><th>Status</th><th></th></tr></thead><tbody>' +
        years.map(function (y) {
          return '<tr><td><b>' + esc(y.name) + '</b></td><td>' + esc(y.startDate) + '</td><td>' + esc(y.endDate) + '</td><td>' + yearStatusBadge(y.status) + '</td>' +
            '<td style="white-space:nowrap"><button class="btn small secondary" data-edit="' + y.id + '">Edit</button> ' +
            (y.status !== 'Active' ? '<button class="btn small secondary" data-activate="' + y.id + '">Set active</button> ' : '') +
            '<button class="btn small danger" data-del="' + y.id + '">Delete</button></td></tr>';
        }).join('') + '</tbody></table></div></div>' +
        '<p class="muted small">Business rules: only one year can be Active — activating a year moves the previous Active year to Completed. End date must be after start date. Years linked to classes or students cannot have their dates changed or be deleted.</p>';
      filterRows('q', 'tbl');
      $('#add-year').onclick = function () { yearForm(null); };
      contentEl.querySelectorAll('[data-edit]').forEach(function (b) { b.onclick = function () { yearForm(byId(years, b.dataset.edit)); }; });
      contentEl.querySelectorAll('[data-activate]').forEach(function (b) {
        b.onclick = async function () {
          try { await api.updateAcademicYears(b.dataset.activate, { status: 'Active' }); toast('Academic year activated.', 'success'); renderAcademicYears(); }
          catch (e) { toast(e.message, 'error'); }
        };
      });
      contentEl.querySelectorAll('[data-del]').forEach(function (b) {
        b.onclick = async function () {
          if (!confirmDlg('Delete this academic year?')) return;
          try { await api.deleteAcademicYears(b.dataset.del); toast('Deleted.', 'success'); renderAcademicYears(); }
          catch (e) { toast(e.message, 'error'); }
        };
      });
    } catch (e) { showError(e.message); }
  }
  function yearForm(y) {
    openModal(y ? 'Edit academic year' : 'New academic year',
      field('Name', 'name', y ? y.name : '', 'text', true) +
      field('Start date', 'startDate', y ? y.startDate : '', 'date', true) +
      field('End date', 'endDate', y ? y.endDate : '', 'date', true) +
      selectField('Status', 'status', ['Planned', 'Active', 'Completed', 'Cancelled'].map(function (s) { return { value: s, label: s }; }), y ? y.status : 'Planned'),
      async function (data) {
        try {
          if (y) await api.updateAcademicYears(y.id, data);
          else await api.createAcademicYears(data);
          closeModal(); toast('Saved.', 'success'); renderAcademicYears();
        } catch (e) { toast(e.message, 'error'); }
      });
  }

  // ---------------------------------------------------------------- page: stages & grades
  async function renderStages() {
    contentEl.innerHTML = loadingHtml();
    try {
      var stages = await api.listStages();
      var grades = await api.listGradeLevels();
      state.cache.stages = stages; state.cache.grades = grades;
      contentEl.innerHTML =
        '<div class="toolbar"><span class="spacer"></span>' +
        '<button class="btn secondary" id="add-grade">+ New grade level</button>' +
        '<button class="btn" id="add-stage">+ New stage</button></div>' +
        stages.map(function (s) {
          var gs = grades.filter(function (g) { return g.stageId === s.id; });
          return '<div class="card"><h2>' + esc(s.name) + ' ' + statusBadge(s.isActive) +
            ' <button class="btn small secondary" data-stage-edit="' + s.id + '">Edit</button></h2>' +
            (gs.length ? '<div class="table-wrap"><table><thead><tr><th>Grade</th><th>Status</th><th></th></tr></thead><tbody>' +
              gs.map(function (g) {
                return '<tr><td>' + esc(g.name) + '</td><td>' + statusBadge(g.isActive) + '</td>' +
                  '<td><button class="btn small secondary" data-grade-edit="' + g.id + '">Edit</button> ' +
                  '<button class="btn small danger" data-grade-del="' + g.id + '">Delete</button></td></tr>';
              }).join('') + '</tbody></table></div>' : '<p class="muted">No grade levels yet.</p>') + '</div>';
        }).join('') +
        '<p class="muted small">A grade name must be unique inside its stage. Disabling a stage prevents using it in new operations.</p>';
      $('#add-stage').onclick = function () {
        openModal('New stage', field('Name', 'name', '', 'text', true) + checkboxField('Active', 'isActive', true),
          async function (data) {
            try { await api.createStages({ name: data.name, isActive: boolVal(data, 'isActive', true) }); closeModal(); toast('Saved.', 'success'); renderStages(); }
            catch (e) { toast(e.message, 'error'); }
          });
      };
      $('#add-grade').onclick = function () { gradeForm(null, stages); };
      contentEl.querySelectorAll('[data-stage-edit]').forEach(function (b) {
        b.onclick = function () {
          var s = byId(stages, b.dataset.stageEdit);
          openModal('Edit stage', field('Name', 'name', s.name, 'text', true) + checkboxField('Active', 'isActive', s.isActive),
            async function (data) {
              try { await api.updateStages(s.id, { name: data.name, isActive: boolVal(data, 'isActive', s.isActive) }); closeModal(); toast('Saved.', 'success'); renderStages(); }
              catch (e) { toast(e.message, 'error'); }
            });
        };
      });
      contentEl.querySelectorAll('[data-grade-edit]').forEach(function (b) { b.onclick = function () { gradeForm(byId(grades, b.dataset.gradeEdit), stages); }; });
      contentEl.querySelectorAll('[data-grade-del]').forEach(function (b) {
        b.onclick = async function () {
          if (!confirmDlg('Delete this grade level?')) return;
          try { await api.deleteGradeLevels(b.dataset.gradeDel); toast('Deleted.', 'success'); renderStages(); }
          catch (e) { toast(e.message, 'error'); }
        };
      });
    } catch (e) { showError(e.message); }
  }
  function gradeForm(g, stages) {
    openModal(g ? 'Edit grade level' : 'New grade level',
      field('Name', 'name', g ? g.name : '', 'text', true) +
      selectField('Stage', 'stageId', stages.map(function (s) { return { value: s.id, label: s.name }; }), g ? g.stageId : stages[0].id, true) +
      checkboxField('Active', 'isActive', g ? g.isActive : true),
      async function (data) {
        try {
          var body = { name: data.name, stageId: Number(data.stageId), isActive: boolVal(data, 'isActive', true) };
          if (g) await api.updateGradeLevels(g.id, body); else await api.createGradeLevels(body);
          closeModal(); toast('Saved.', 'success'); renderStages();
        } catch (e) { toast(e.message, 'error'); }
      });
  }

  // ---------------------------------------------------------------- page: subjects
  async function renderSubjects() {
    contentEl.innerHTML = loadingHtml();
    try {
      await loadAll();
      var c = state.cache;
      contentEl.innerHTML =
        '<div class="toolbar">' + searchBox('q', 'Search subjects…') + '<span class="spacer"></span>' +
        '<button class="btn secondary" id="add-gs">+ Assign subject to grade</button>' +
        '<button class="btn" id="add-subject">+ New subject</button></div>' +
        '<div class="card"><h2>Subjects</h2><div class="table-wrap"><table id="tbl"><thead><tr><th>Name</th><th>Status</th><th></th></tr></thead><tbody>' +
        c.subjects.map(function (s) {
          return '<tr><td><b>' + esc(s.name) + '</b></td><td>' + statusBadge(s.isActive) + '</td>' +
            '<td><button class="btn small secondary" data-edit="' + s.id + '">Edit</button> ' +
            '<button class="btn small danger" data-del="' + s.id + '">Delete</button></td></tr>';
        }).join('') + '</tbody></table></div></div>' +
        '<div class="card"><h2>Subject assignments by grade and year</h2><div class="table-wrap"><table><thead><tr><th>Subject</th><th>Grade</th><th>Academic year</th><th></th></tr></thead><tbody>' +
        c.gradeSubjects.map(function (gs) {
          return '<tr><td>' + esc(nameOf(c.subjects, gs.subjectId)) + '</td><td>' + esc(nameOf(c.grades, gs.gradeLevelId)) + '</td><td>' + esc(nameOf(c.years, gs.academicYearId)) + '</td>' +
            '<td><button class="btn small danger" data-gs-del="' + gs.id + '">Remove</button></td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<p class="muted small">A subject is taught to a grade only in a specific academic year. Teaching assignments can only use subjects assigned to that grade and year.</p></div>';
      filterRows('q', 'tbl');
      $('#add-subject').onclick = function () {
        openModal('New subject', field('Name', 'name', '', 'text', true) + checkboxField('Active', 'isActive', true),
          async function (data) {
            try { await api.createSubjects({ name: data.name, isActive: boolVal(data, 'isActive', true) }); closeModal(); toast('Saved.', 'success'); renderSubjects(); }
            catch (e) { toast(e.message, 'error'); }
          });
      };
      $('#add-gs').onclick = function () {
        openModal('Assign subject to grade',
          selectField('Subject', 'subjectId', c.subjects.map(function (s) { return { value: s.id, label: s.name }; }), null, true) +
          selectField('Grade', 'gradeLevelId', c.grades.map(function (g) { return { value: g.id, label: g.name }; }), null, true) +
          selectField('Academic year', 'academicYearId', c.years.map(function (y) { return { value: y.id, label: y.name }; }), c.activeYear.id, true),
          async function (data) {
            try {
              await api.createGradeSubjects({ subjectId: Number(data.subjectId), gradeLevelId: Number(data.gradeLevelId), academicYearId: Number(data.academicYearId) });
              closeModal(); toast('Saved.', 'success'); renderSubjects();
            } catch (e) { toast(e.message, 'error'); }
          });
      };
      contentEl.querySelectorAll('[data-edit]').forEach(function (b) {
        b.onclick = function () {
          var s = byId(c.subjects, b.dataset.edit);
          openModal('Edit subject', field('Name', 'name', s.name, 'text', true) + checkboxField('Active', 'isActive', s.isActive),
            async function (data) {
              try { await api.updateSubjects(s.id, { name: data.name, isActive: boolVal(data, 'isActive', s.isActive) }); closeModal(); toast('Saved.', 'success'); renderSubjects(); }
              catch (e) { toast(e.message, 'error'); }
            });
        };
      });
      contentEl.querySelectorAll('[data-del]').forEach(function (b) {
        b.onclick = async function () {
          if (!confirmDlg('Delete this subject?')) return;
          try { await api.deleteSubjects(b.dataset.del); toast('Deleted.', 'success'); renderSubjects(); }
          catch (e) { toast(e.message, 'error'); }
        };
      });
      contentEl.querySelectorAll('[data-gs-del]').forEach(function (b) {
        b.onclick = async function () {
          if (!confirmDlg('Remove this subject assignment?')) return;
          try { await api.deleteGradeSubjects(b.dataset.gsDel); toast('Removed.', 'success'); renderSubjects(); }
          catch (e) { toast(e.message, 'error'); }
        };
      });
    } catch (e) { showError(e.message); }
  }

  // ---------------------------------------------------------------- page: students
  async function renderStudents() {
    contentEl.innerHTML = loadingHtml();
    try {
      await loadAll();
      var c = state.cache;
      var canEdit = state.user.role === 'Admin' || state.user.role === 'Affairs';
      contentEl.innerHTML =
        '<div class="toolbar">' + searchBox('q', 'Search students…') + '<span class="spacer"></span>' +
        (canEdit ? '<button class="btn" id="add-student">+ New student</button>' : '') + '</div>' +
        '<div class="card"><div class="table-wrap"><table id="tbl"><thead><tr><th>Name</th><th>Date of birth</th><th>Gender</th><th>Phone</th><th>Class</th><th>Status</th><th></th></tr></thead><tbody>' +
        c.students.map(function (s) {
          var enr = c.enrollments.find(function (e) { return e.studentId === s.id && e.status === 'Active'; });
          return '<tr><td><b>' + esc(s.fullName) + '</b></td><td>' + esc(s.dateOfBirth) + '</td><td>' + esc(s.gender) + '</td><td>' + esc(s.phoneNumber || '—') + '</td>' +
            '<td>' + esc(enr ? nameOf(c.classes, enr.classId) : '—') + '</td><td>' + statusBadge(s.isActive) + '</td>' +
            '<td style="white-space:nowrap">' + (canEdit
              ? '<button class="btn small secondary" data-edit="' + s.id + '">Edit</button> ' +
                '<button class="btn small ' + (s.isActive ? 'secondary' : '') + '" data-toggle="' + s.id + '">' + (s.isActive ? 'Deactivate' : 'Activate') + '</button>'
              : '<span class="muted small">View only</span>') + '</td></tr>';
        }).join('') + '</tbody></table></div></div>' +
        '<p class="muted small">Deactivating a student keeps all their old records — it does not delete history. A student can have only one active enrollment per academic year.</p>';
      filterRows('q', 'tbl');
      if (canEdit) {
        $('#add-student').onclick = function () { studentForm(null); };
        contentEl.querySelectorAll('[data-edit]').forEach(function (b) { b.onclick = function () { studentForm(byId(c.students, b.dataset.edit)); }; });
        contentEl.querySelectorAll('[data-toggle]').forEach(function (b) {
          b.onclick = async function () {
            var s = byId(c.students, b.dataset.toggle);
            try { await api.updateStudents(s.id, { isActive: !s.isActive }); toast('Saved.', 'success'); renderStudents(); }
            catch (e) { toast(e.message, 'error'); }
          };
        });
      }
    } catch (e) { showError(e.message); }
  }
  function studentForm(s) {
    openModal(s ? 'Edit student' : 'New student',
      field('Full name', 'fullName', s ? s.fullName : '', 'text', true) +
      field('Date of birth', 'dateOfBirth', s ? s.dateOfBirth : '', 'date', true) +
      selectField('Gender', 'gender', [{ value: 'Male', label: 'Male' }, { value: 'Female', label: 'Female' }], s ? s.gender : 'Male', true) +
      field('Address', 'address', s ? s.address : '') +
      field('Phone number', 'phoneNumber', s ? s.phoneNumber : '', 'tel') +
      (s ? checkboxField('Active', 'isActive', s.isActive) : ''),
      async function (data) {
        try {
          var body = { fullName: data.fullName, dateOfBirth: data.dateOfBirth, gender: data.gender, address: data.address, phoneNumber: data.phoneNumber };
          if (s) body.isActive = boolVal(data, 'isActive', s.isActive);
          if (s) await api.updateStudents(s.id, body); else await api.createStudents(body);
          closeModal(); toast('Saved.', 'success'); renderStudents();
        } catch (e) { toast(e.message, 'error'); }
      });
  }

  // ---------------------------------------------------------------- page: parents
  async function renderParents() {
    contentEl.innerHTML = loadingHtml();
    try {
      await loadAll();
      var c = state.cache;
      contentEl.innerHTML =
        '<div class="toolbar">' + searchBox('q', 'Search parents…') + '<span class="spacer"></span>' +
        '<button class="btn secondary" id="link-parent">+ Link parent to student</button>' +
        '<button class="btn" id="add-parent">+ New parent</button></div>' +
        '<div class="card"><div class="table-wrap"><table id="tbl"><thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Children</th><th></th></tr></thead><tbody>' +
        c.parents.map(function (p) {
          var kids = c.studentParents.filter(function (l) { return l.parentId === p.id; });
          return '<tr><td><b>' + esc(p.fullName) + '</b></td><td>' + esc(p.phoneNumber) + '</td><td>' + esc(p.email || '—') + '</td>' +
            '<td>' + (kids.length ? kids.map(function (l) { return esc(nameOf(c.students, l.studentId)) + ' (' + esc(l.relationshipType) + (l.isPrimaryContact ? ', primary' : '') + ')'; }).join('<br>') : '<span class="muted">—</span>') + '</td>' +
            '<td><button class="btn small secondary" data-edit="' + p.id + '">Edit</button> ' +
            '<button class="btn small danger" data-del="' + p.id + '">Delete</button></td></tr>';
        }).join('') + '</tbody></table></div></div>' +
        '<p class="muted small">A parent can have more than one child, and a student can have more than one parent. Parents only see their own children — enforced by the backend.</p>';
      filterRows('q', 'tbl');
      $('#add-parent').onclick = function () { parentForm(null); };
      $('#link-parent').onclick = function () {
        openModal('Link parent to student',
          selectField('Parent', 'parentId', c.parents.map(function (p) { return { value: p.id, label: p.fullName }; }), null, true) +
          selectField('Student', 'studentId', c.students.map(function (s) { return { value: s.id, label: s.fullName }; }), null, true) +
          selectField('Relationship', 'relationshipType', ['Father', 'Mother', 'Guardian'].map(function (r) { return { value: r, label: r }; }), 'Father') +
          checkboxField('Primary contact', 'isPrimaryContact', true) +
          checkboxField('Can receive notifications', 'canReceiveNotifications', true),
          async function (data) {
            try {
              await api.linkParent({ parentId: Number(data.parentId), studentId: Number(data.studentId), relationshipType: data.relationshipType, isPrimaryContact: boolVal(data, 'isPrimaryContact', true), canReceiveNotifications: boolVal(data, 'canReceiveNotifications', true) });
              closeModal(); toast('Linked.', 'success'); renderParents();
            } catch (e) { toast(e.message, 'error'); }
          });
      };
      contentEl.querySelectorAll('[data-edit]').forEach(function (b) { b.onclick = function () { parentForm(byId(c.parents, b.dataset.edit)); }; });
      contentEl.querySelectorAll('[data-del]').forEach(function (b) {
        b.onclick = async function () {
          if (!confirmDlg('Delete this parent?')) return;
          try { await api.deleteParents(b.dataset.del); toast('Deleted.', 'success'); renderParents(); }
          catch (e) { toast(e.message, 'error'); }
        };
      });
    } catch (e) { showError(e.message); }
  }
  function parentForm(p) {
    openModal(p ? 'Edit parent' : 'New parent',
      field('Full name', 'fullName', p ? p.fullName : '', 'text', true) +
      field('Phone number', 'phoneNumber', p ? p.phoneNumber : '', 'tel', true) +
      field('Email', 'email', p ? p.email : '', 'email') +
      field('Address', 'address', p ? p.address : ''),
      async function (data) {
        try {
          if (p) await api.updateParents(p.id, data); else await api.createParents(data);
          closeModal(); toast('Saved.', 'success'); renderParents();
        } catch (e) { toast(e.message, 'error'); }
      });
  }

  // ---------------------------------------------------------------- page: teachers
  async function renderTeachers() {
    contentEl.innerHTML = loadingHtml();
    try {
      await loadAll();
      var c = state.cache;
      contentEl.innerHTML =
        '<div class="toolbar">' + searchBox('q', 'Search teachers…') + '<span class="spacer"></span>' +
        '<button class="btn" id="add-teacher">+ New teacher</button></div>' +
        '<div class="card"><div class="table-wrap"><table id="tbl"><thead><tr><th>Name</th><th>Phone</th><th>Hire date</th><th>Teaches</th><th>Status</th><th></th></tr></thead><tbody>' +
        c.teachers.map(function (t) {
          var subs = c.assignments.filter(function (a) { return a.teacherId === t.id && a.isActive; })
            .map(function (a) { var gs = byId(c.gradeSubjects, a.gradeSubjectId); return gs ? nameOf(c.subjects, gs.subjectId) + ' (' + nameOf(c.classes, a.classId) + ')' : ''; })
            .filter(function (x, i, arr) { return x && arr.indexOf(x) === i; });
          return '<tr><td><b>' + esc(t.fullName) + '</b></td><td>' + esc(t.phoneNumber) + '</td><td>' + esc(t.hireDate) + '</td>' +
            '<td>' + (subs.length ? esc(subs.join(', ')) : '<span class="muted">—</span>') + '</td><td>' + statusBadge(t.isActive) + '</td>' +
            '<td style="white-space:nowrap"><button class="btn small secondary" data-edit="' + t.id + '">Edit</button> ' +
            '<button class="btn small secondary" data-toggle="' + t.id + '">' + (t.isActive ? 'Deactivate' : 'Activate') + '</button></td></tr>';
        }).join('') + '</tbody></table></div></div>' +
        '<p class="muted small">Phone numbers must be unique. Deactivating a teacher keeps their history; their active assignments should be ended first.</p>';
      filterRows('q', 'tbl');
      $('#add-teacher').onclick = function () { teacherForm(null); };
      contentEl.querySelectorAll('[data-edit]').forEach(function (b) { b.onclick = function () { teacherForm(byId(c.teachers, b.dataset.edit)); }; });
      contentEl.querySelectorAll('[data-toggle]').forEach(function (b) {
        b.onclick = async function () {
          var t = byId(c.teachers, b.dataset.toggle);
          try { await api.updateTeachers(t.id, { isActive: !t.isActive }); toast('Saved.', 'success'); renderTeachers(); }
          catch (e) { toast(e.message, 'error'); }
        };
      });
    } catch (e) { showError(e.message); }
  }
  function teacherForm(t) {
    openModal(t ? 'Edit teacher' : 'New teacher',
      field('Full name', 'fullName', t ? t.fullName : '', 'text', true) +
      field('Phone number', 'phoneNumber', t ? t.phoneNumber : '', 'tel', true) +
      field('Address', 'address', t ? t.address : '') +
      field('Hire date', 'hireDate', t ? t.hireDate : todayISO(), 'date', true) +
      (t ? checkboxField('Active', 'isActive', t.isActive) : ''),
      async function (data) {
        try {
          var body = { fullName: data.fullName, phoneNumber: data.phoneNumber, address: data.address, hireDate: data.hireDate };
          if (t) body.isActive = boolVal(data, 'isActive', t.isActive);
          if (t) await api.updateTeachers(t.id, body); else await api.createTeachers(body);
          closeModal(); toast('Saved.', 'success'); renderTeachers();
        } catch (e) { toast(e.message, 'error'); }
      });
  }

  // ---------------------------------------------------------------- page: classes
  async function renderClasses() {
    contentEl.innerHTML = loadingHtml();
    try {
      await loadAll();
      var c = state.cache;
      contentEl.innerHTML =
        '<div class="toolbar">' + searchBox('q', 'Search classes…') + '<span class="spacer"></span>' +
        '<button class="btn" id="add-class">+ New class</button></div>' +
        '<div class="card"><div class="table-wrap"><table id="tbl"><thead><tr><th>Class</th><th>Grade</th><th>Academic year</th><th>Enrolled / Capacity</th><th>Status</th><th></th></tr></thead><tbody>' +
        c.classes.map(function (cl) {
          var n = c.enrollments.filter(function (e) { return e.classId === cl.id && e.status === 'Active'; }).length;
          var full = n >= cl.capacity;
          return '<tr><td><b>' + esc(cl.name) + '</b></td><td>' + esc(nameOf(c.grades, cl.gradeLevelId)) + '</td><td>' + esc(nameOf(c.years, cl.academicYearId)) + '</td>' +
            '<td>' + n + ' / ' + cl.capacity + ' ' + (full ? badge('Full', 'red') : '') + '</td><td>' + statusBadge(cl.isActive) + '</td>' +
            '<td><button class="btn small secondary" data-edit="' + cl.id + '">Edit</button> ' +
            '<button class="btn small danger" data-del="' + cl.id + '">Delete</button></td></tr>';
        }).join('') + '</tbody></table></div></div>' +
        '<p class="muted small">Class names are unique inside a grade and year. Capacity must be greater than zero and cannot be reduced below the number of enrolled students.</p>';
      filterRows('q', 'tbl');
      $('#add-class').onclick = function () { classForm(null, c); };
      contentEl.querySelectorAll('[data-edit]').forEach(function (b) { b.onclick = function () { classForm(byId(c.classes, b.dataset.edit), c); }; });
      contentEl.querySelectorAll('[data-del]').forEach(function (b) {
        b.onclick = async function () {
          if (!confirmDlg('Delete this class?')) return;
          try { await api.deleteClasses(b.dataset.del); toast('Deleted.', 'success'); renderClasses(); }
          catch (e) { toast(e.message, 'error'); }
        };
      });
    } catch (e) { showError(e.message); }
  }
  function classForm(cl, c) {
    openModal(cl ? 'Edit class' : 'New class',
      field('Class name (e.g. 1A)', 'name', cl ? cl.name : '', 'text', true) +
      field('Capacity', 'capacity', cl ? cl.capacity : 30, 'number', true, 'min="1"') +
      selectField('Grade', 'gradeLevelId', c.grades.map(function (g) { return { value: g.id, label: g.name }; }), cl ? cl.gradeLevelId : 1, true) +
      selectField('Academic year', 'academicYearId', c.years.map(function (y) { return { value: y.id, label: y.name }; }), cl ? cl.academicYearId : c.activeYear.id, true) +
      (cl ? checkboxField('Active', 'isActive', cl.isActive) : ''),
      async function (data) {
        try {
          var body = { name: data.name, capacity: Number(data.capacity), gradeLevelId: Number(data.gradeLevelId), academicYearId: Number(data.academicYearId) };
          if (cl) body.isActive = boolVal(data, 'isActive', cl.isActive);
          if (cl) await api.updateClasses(cl.id, body); else await api.createClasses(body);
          closeModal(); toast('Saved.', 'success'); renderClasses();
        } catch (e) { toast(e.message, 'error'); }
      });
  }

  // ---------------------------------------------------------------- page: enrollments
  async function renderEnrollments() {
    contentEl.innerHTML = loadingHtml();
    try {
      await loadAll();
      var c = state.cache;
      var canEnroll = state.user.role === 'Admin' || state.user.role === 'Affairs';
      var canTransfer = state.user.role === 'Admin';
      contentEl.innerHTML =
        '<div class="toolbar">' + searchBox('q', 'Search enrollments…') + '<span class="spacer"></span>' +
        (canEnroll ? '<button class="btn" id="add-enr">+ Enroll student</button>' : '') + '</div>' +
        '<div class="card"><div class="table-wrap"><table id="tbl"><thead><tr><th>Student</th><th>Class</th><th>Academic year</th><th>Enrolled on</th><th>Status</th><th></th></tr></thead><tbody>' +
        c.enrollments.map(function (e) {
          return '<tr><td><b>' + esc(nameOf(c.students, e.studentId)) + '</b></td><td>' + esc(nameOf(c.classes, e.classId)) + '</td><td>' + esc(nameOf(c.years, e.academicYearId)) + '</td>' +
            '<td>' + esc(e.enrollmentDate) + '</td><td>' + (e.status === 'Active' ? badge('Active', 'green') : badge(e.status, 'gray')) + '</td>' +
            '<td>' + (e.status === 'Active' && canTransfer ? '<button class="btn small secondary" data-transfer="' + e.id + '">Transfer</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div></div>' +
        '<p class="muted small">A student has one active enrollment per academic year. Transferring keeps the old enrollment as history (status "Transferred") and creates a new active one. Class capacity is enforced.</p>';
      filterRows('q', 'tbl');
      if (canEnroll) $('#add-enr').onclick = function () {
        var unenrolled = c.students.filter(function (s) {
          return s.isActive && !c.enrollments.some(function (e) { return e.studentId === s.id && e.academicYearId === c.activeYear.id && e.status === 'Active'; });
        });
        openModal('Enroll student',
          (unenrolled.length
            ? selectField('Student', 'studentId', unenrolled.map(function (s) { return { value: s.id, label: s.fullName }; }), null, true)
            : '<p class="muted">Every active student is already enrolled in ' + esc(c.activeYear.name) + '.</p>') +
          selectField('Class', 'classId', c.classes.filter(function (cl) { return cl.academicYearId === c.activeYear.id; }).map(function (cl) {
            var n = c.enrollments.filter(function (e) { return e.classId === cl.id && e.status === 'Active'; }).length;
            return { value: cl.id, label: cl.name + ' (' + n + '/' + cl.capacity + ')' };
          }), null, true) +
          field('Enrollment date', 'enrollmentDate', todayISO(), 'date', true),
          async function (data) {
            if (!data.studentId) { toast('No student available to enroll.', 'error'); return; }
            try {
              await api.createEnrollments({ studentId: Number(data.studentId), classId: Number(data.classId), academicYearId: c.activeYear.id, enrollmentDate: data.enrollmentDate });
              closeModal(); toast('Student enrolled.', 'success'); renderEnrollments();
            } catch (e) { toast(e.message, 'error'); }
          });
      };
      contentEl.querySelectorAll('[data-transfer]').forEach(function (b) {
        b.onclick = function () {
          var e = byId(c.enrollments, b.dataset.transfer);
          var others = c.classes.filter(function (cl) { return cl.id !== e.classId && cl.academicYearId === e.academicYearId; });
          openModal('Transfer ' + nameOf(c.students, e.studentId),
            selectField('New class', 'classId', others.map(function (cl) {
              var n = c.enrollments.filter(function (x) { return x.classId === cl.id && x.status === 'Active'; }).length;
              return { value: cl.id, label: cl.name + ' (' + n + '/' + cl.capacity + ')' };
            }), null, true),
            async function (data) {
              try {
                await api.transferEnrollment(e.id, Number(data.classId));
                closeModal(); toast('Student transferred.', 'success'); renderEnrollments();
              } catch (e2) { toast(e2.message, 'error'); }
            });
        };
      });
    } catch (e) { showError(e.message); }
  }

  // ---------------------------------------------------------------- page: assignments
  async function renderAssignments() {
    contentEl.innerHTML = loadingHtml();
    try {
      await loadAll();
      var c = state.cache;
      contentEl.innerHTML =
        '<div class="toolbar"><span class="spacer"></span><button class="btn" id="add-asg">+ New assignment</button></div>' +
        '<div class="card"><div class="table-wrap"><table><thead><tr><th>Teacher</th><th>Class</th><th>Subject</th><th>Assigned</th><th>End</th><th>Status</th><th></th></tr></thead><tbody>' +
        c.assignments.map(function (a) {
          return '<tr><td><b>' + esc(nameOf(c.teachers, a.teacherId)) + '</b></td><td>' + esc(nameOf(c.classes, a.classId)) + '</td><td>' + esc(gradeSubjectLabel(byId(c.gradeSubjects, a.gradeSubjectId))) + '</td>' +
            '<td>' + esc(a.assignedDate) + '</td><td>' + esc(a.endDate || '—') + '</td><td>' + (a.isActive ? badge('Active', 'green') : badge('Ended', 'gray')) + '</td>' +
            '<td>' + (a.isActive ? '<button class="btn small secondary" data-end="' + a.id + '">End assignment</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div></div>' +
        '<p class="muted small">An assignment links a teacher to a class and a subject. The subject must be assigned to the grade and year of the class. No duplicate active assignment for the same teacher, class and subject.</p>';
      $('#add-asg').onclick = function () {
        openModal('New teaching assignment',
          selectField('Teacher', 'teacherId', c.teachers.filter(function (t) { return t.isActive; }).map(function (t) { return { value: t.id, label: t.fullName }; }), null, true) +
          selectField('Class', 'classId', c.classes.map(function (cl) { return { value: cl.id, label: cl.name + ' · ' + nameOf(c.grades, cl.gradeLevelId) + ' · ' + nameOf(c.years, cl.academicYearId) }; }), null, true) +
          selectField('Subject (grade + year)', 'gradeSubjectId', c.gradeSubjects.map(function (gs) { return { value: gs.id, label: gradeSubjectLabel(gs) + ' · ' + nameOf(c.years, gs.academicYearId) }; }), null, true) +
          field('Assigned date', 'assignedDate', todayISO(), 'date', true),
          async function (data) {
            try {
              await api.createAssignments({ teacherId: Number(data.teacherId), classId: Number(data.classId), gradeSubjectId: Number(data.gradeSubjectId), assignedDate: data.assignedDate });
              closeModal(); toast('Assignment created.', 'success'); renderAssignments();
            } catch (e) { toast(e.message, 'error'); }
          });
      };
      contentEl.querySelectorAll('[data-end]').forEach(function (b) {
        b.onclick = async function () {
          if (!confirmDlg('End this assignment? Past assignments are kept as history.')) return;
          try { await api.updateAssignments(b.dataset.end, { isActive: false }); toast('Assignment ended.', 'success'); renderAssignments(); }
          catch (e) { toast(e.message, 'error'); }
        };
      });
    } catch (e) { showError(e.message); }
  }

  // ---------------------------------------------------------------- page: attendance
  var attState = { classId: null, date: todayISO(), marks: {} };
  async function renderAttendance() {
    contentEl.innerHTML = loadingHtml();
    try {
      await loadAll();
      var c = state.cache;
      var myClasses = c.classes;
      if (state.user.role === 'Teacher') {
        var ids = c.assignments.filter(function (a) { return a.teacherId === state.user.linkedId && a.isActive; }).map(function (a) { return a.classId; });
        myClasses = c.classes.filter(function (cl) { return ids.includes(cl.id); });
      }
      if (!attState.classId || !byId(myClasses, attState.classId)) attState.classId = myClasses.length ? myClasses[0].id : null;
      contentEl.innerHTML =
        '<div class="card"><div class="toolbar">' +
        '<label style="margin:0">Class</label><select id="att-class" style="max-width:220px">' +
        myClasses.map(function (cl) { return '<option value="' + cl.id + '"' + (cl.id === attState.classId ? ' selected' : '') + '>' + esc(cl.name) + ' · ' + esc(nameOf(c.grades, cl.gradeLevelId)) + '</option>'; }).join('') +
        '</select>' +
        '<label style="margin:0">Date</label><input id="att-date" type="date" value="' + attState.date + '" style="max-width:180px">' +
        '<span class="spacer"></span><button class="btn" id="att-load">Load students</button></div>' +
        '<p class="muted small">Teachers can only record attendance for classes assigned to them — the backend checks this too. One record per student per day; saving twice is blocked.</p></div>' +
        '<div id="att-body"></div>';
      $('#att-load').onclick = loadAttendanceSheet;
      $('#att-class').onchange = function (e) { attState.classId = Number(e.target.value); };
      $('#att-date').onchange = function (e) { attState.date = e.target.value; };
      loadAttendanceSheet();
    } catch (e) { showError(e.message); }
  }
  async function loadAttendanceSheet() {
    var body = $('#att-body');
    if (!body) return;
    body.innerHTML = loadingHtml();
    try {
      var c = state.cache;
      var enrs = c.enrollments.filter(function (e) { return e.classId === attState.classId && e.status === 'Active'; });
      var existing = await api.listAttendance({ date: attState.date });
      var byEnr = {};
      existing.forEach(function (a) { byEnr[a.studentEnrollmentId] = a; });
      attState.marks = {};
      enrs.forEach(function (e) { attState.marks[e.id] = byEnr[e.id] ? byEnr[e.id].status : 'Present'; });
      var allRecorded = enrs.length > 0 && enrs.every(function (e) { return !!byEnr[e.id]; });
      body.innerHTML =
        '<div class="card"><h2>Class ' + esc(nameOf(c.classes, attState.classId)) + ' — ' + esc(attState.date) + ' (' + esc(dayName(attState.date)) + ')</h2>' +
        (allRecorded ? '<div class="error-box" style="background:#dcfce7;border-color:#bbf7d0;color:#166534">Attendance for this day is already recorded. Change a status below and save to update it.</div>' : '') +
        (enrs.length ? '<div class="table-wrap"><table><thead><tr><th>Student</th><th>Status</th></tr></thead><tbody>' +
          enrs.map(function (e) {
            var s = byId(c.students, e.studentId);
            var cur = attState.marks[e.id];
            return '<tr><td><b>' + esc(s.fullName) + '</b>' + (byEnr[e.id] ? ' <span class="muted small">(recorded)</span>' : '') + '</td>' +
              '<td><div class="att-btns" data-enr="' + e.id + '">' +
              ['Present', 'Absent', 'Late', 'Excused'].map(function (st) {
                return '<button type="button" data-st="' + st + '" class="' + (cur === st ? 'on-' + st.toLowerCase() : '') + '">' + st + '</button>';
              }).join('') + '</div></td></tr>';
          }).join('') + '</tbody></table></div>' +
          '<div style="margin-top:16px"><button class="btn" id="att-save">Save attendance</button></div>'
          : '<p class="muted">No active enrollments in this class.</p>') + '</div>';
      body.querySelectorAll('.att-btns button').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var wrap = btn.parentElement;
          var enrId = Number(wrap.dataset.enr);
          attState.marks[enrId] = btn.dataset.st;
          wrap.querySelectorAll('button').forEach(function (b) { b.className = b.dataset.st === attState.marks[enrId] ? 'on-' + b.dataset.st.toLowerCase() : ''; });
        });
      });
      var saveBtn = $('#att-save');
      if (saveBtn) saveBtn.onclick = async function () {
        saveBtn.disabled = true; saveBtn.textContent = 'Saving…';
        try {
          var saved = 0, updated = 0;
          for (var i = 0; i < enrs.length; i++) {
            var e = enrs[i];
            var ex = byEnr[e.id];
            if (ex) {
              if (ex.status !== attState.marks[e.id]) { await api.updateAttendance(ex.id, { status: attState.marks[e.id] }); updated++; }
            } else {
              await api.createAttendance({ studentEnrollmentId: e.id, date: attState.date, status: attState.marks[e.id] });
              saved++;
            }
          }
          toast('Attendance saved: ' + saved + ' new, ' + updated + ' updated.', 'success');
          loadAttendanceSheet();
        } catch (e2) { toast(e2.message, 'error'); saveBtn.disabled = false; saveBtn.textContent = 'Save attendance'; }
      };
    } catch (e) { body.innerHTML = '<div class="error-box">' + esc(e.message) + '</div>'; }
  }

  // ---------------------------------------------------------------- page: exams & grades
  async function renderGrades() {
    contentEl.innerHTML = loadingHtml();
    try {
      await loadAll();
      var c = state.cache;
      var assessments = await api.listAssessments();
      var grades = await api.listGrades();
      var canEdit = state.user.role === 'Admin' || state.user.role === 'Teacher';
      contentEl.innerHTML =
        '<div class="toolbar"><span class="spacer"></span>' +
        (canEdit ? '<button class="btn" id="add-assessment">+ New assessment</button>' : '') + '</div>' +
        assessments.map(function (a) {
          var gs = byId(c.gradeSubjects, a.gradeSubjectId);
          var enrs = c.enrollments.filter(function (e) { return e.classId === a.classId && e.status === 'Active'; });
          var gmap = {};
          grades.filter(function (g) { return g.assessmentId === a.id; }).forEach(function (g) { gmap[g.studentEnrollmentId] = g; });
          return '<div class="card"><h2>' + esc(a.name) + ' ' + badge('Max ' + a.maxScore, 'blue') + '</h2>' +
            '<p class="muted">' + esc(gradeSubjectLabel(gs)) + ' · Class ' + esc(nameOf(c.classes, a.classId)) + ' · ' + esc(a.assessmentDate) + '</p>' +
            '<div class="table-wrap"><table><thead><tr><th>Student</th><th>Score</th>' + (canEdit ? '<th></th>' : '') + '</tr></thead><tbody>' +
            enrs.map(function (e) {
              var s = byId(c.students, e.studentId);
              var g = gmap[e.id];
              return '<tr><td><b>' + esc(s.fullName) + '</b></td>' +
                '<td>' + (g ? '<b>' + esc(g.score) + '</b> / ' + a.maxScore : '<span class="muted">Not graded</span>') + '</td>' +
                (canEdit ? '<td><button class="btn small secondary" data-grade="' + a.id + ':' + e.id + '">' + (g ? 'Edit grade' : 'Enter grade') + '</button></td>' : '') + '</tr>';
            }).join('') + '</tbody></table></div></div>';
        }).join('') +
        (assessments.length ? '' : '<div class="card"><p class="muted">No assessments yet. Create one to start entering grades.</p></div>') +
        '<p class="muted small">Scores must be between 0 and the max score. Teachers can only enter grades for subjects and classes assigned to them.</p>';
      if (canEdit) {
        $('#add-assessment').onclick = function () {
          openModal('New assessment',
            field('Name (e.g. Math Quiz 1)', 'name', '', 'text', true) +
            selectField('Class', 'classId', c.classes.map(function (cl) { return { value: cl.id, label: cl.name + ' · ' + nameOf(c.grades, cl.gradeLevelId) }; }), null, true) +
            selectField('Subject (grade + year)', 'gradeSubjectId', c.gradeSubjects.map(function (gs) { return { value: gs.id, label: gradeSubjectLabel(gs) + ' · ' + nameOf(c.years, gs.academicYearId) }; }), null, true) +
            field('Date', 'assessmentDate', todayISO(), 'date', true) +
            field('Max score', 'maxScore', 20, 'number', true, 'min="1"'),
            async function (data) {
              try {
                await api.createAssessments({ name: data.name, classId: Number(data.classId), gradeSubjectId: Number(data.gradeSubjectId), assessmentDate: data.assessmentDate, maxScore: Number(data.maxScore) });
                closeModal(); toast('Assessment created.', 'success'); renderGrades();
              } catch (e) { toast(e.message, 'error'); }
            });
        };
        contentEl.querySelectorAll('[data-grade]').forEach(function (b) {
          b.onclick = function () {
            var parts = b.dataset.grade.split(':');
            var a = byId(assessments, parts[0]);
            var enr = byId(c.enrollments, parts[1]);
            var g = grades.find(function (x) { return x.assessmentId === a.id && x.studentEnrollmentId === enr.id; });
            openModal('Grade — ' + nameOf(c.students, enr.studentId) + ' (' + a.name + ')',
              '<p class="muted" style="margin-bottom:12px">Max score: <b>' + a.maxScore + '</b>. Enter a score from 0 to ' + a.maxScore + '.</p>' +
              field('Score', 'score', g ? g.score : '', 'number', true, 'min="0" max="' + a.maxScore + '"') +
              field('Notes', 'notes', g ? g.notes : ''),
              async function (data) {
                var score = Number(data.score);
                if (isNaN(score) || score < 0 || score > a.maxScore) { toast('Score must be between 0 and ' + a.maxScore + '.', 'error'); return; }
                try {
                  await api.createGrades({ assessmentId: a.id, studentEnrollmentId: enr.id, score: score, notes: data.notes });
                  closeModal(); toast('Grade saved.', 'success'); renderGrades();
                } catch (e) { toast(e.message, 'error'); }
              });
          };
        });
      }
    } catch (e) { showError(e.message); }
  }

  // ---------------------------------------------------------------- page: timetable
  async function renderTimetable() {
    contentEl.innerHTML = loadingHtml();
    try {
      await loadAll();
      var c = state.cache;
      var entries = await api.listTimetable();
      var canEdit = state.user.role === 'Admin';
      var mine = entries;
      if (state.user.role === 'Teacher') mine = entries.filter(function (e) { return e.teacherId === state.user.linkedId; });
      if (state.user.role === 'Student' || state.user.role === 'Parent') {
        var clsIds = [];
        if (state.user.role === 'Student') {
          var enr = c.enrollments.find(function (e) { return e.studentId === state.user.linkedId && e.status === 'Active'; });
          if (enr) clsIds.push(enr.classId);
        } else {
          c.studentParents.filter(function (l) { return l.parentId === state.user.linkedId; }).forEach(function (l) {
            var e2 = c.enrollments.find(function (x) { return x.studentId === l.studentId && x.status === 'Active'; });
            if (e2) clsIds.push(e2.classId);
          });
        }
        mine = entries.filter(function (e) { return clsIds.includes(e.classId); });
      }
      contentEl.innerHTML =
        '<div class="toolbar">' +
        '<select id="tt-class" style="max-width:220px"><option value="">All classes</option>' +
        c.classes.map(function (cl) { return '<option value="' + cl.id + '">' + esc(cl.name) + '</option>'; }).join('') + '</select>' +
        '<span class="spacer"></span>' +
        (canEdit ? '<button class="btn" id="add-tt">+ Add lesson</button>' : '') + '</div>' +
        '<div class="card" id="tt-body">' + timetableHtml(mine) + '</div>' +
        (canEdit ? '<div class="card"><h2>All lessons</h2><div class="table-wrap"><table><thead><tr><th>Day</th><th>Time</th><th>Class</th><th>Subject</th><th>Teacher</th><th>Room</th><th></th></tr></thead><tbody>' +
          entries.map(function (e) {
            return '<tr><td>' + esc(e.dayOfWeek) + '</td><td>' + esc(e.startTime + ' – ' + e.endTime) + '</td><td>' + esc(nameOf(c.classes, e.classId)) + '</td><td>' + esc(gradeSubjectLabelFromCache(e.gradeSubjectId)) + '</td><td>' + esc(nameOf(c.teachers, e.teacherId)) + '</td><td>' + esc(e.room || '—') + '</td>' +
              '<td><button class="btn small danger" data-del="' + e.id + '">Delete</button></td></tr>';
          }).join('') + '</tbody></table></div>' +
          '<p class="muted small">Conflicts are blocked: a teacher cannot be in two lessons at the same time, and a class cannot have two lessons at the same time. A lesson must match a valid teaching assignment.</p></div>' : '');
      $('#tt-class').onchange = function (e) {
        var v = e.target.value;
        var filtered = v ? mine.filter(function (x) { return x.classId === Number(v); }) : mine;
        $('#tt-body').innerHTML = timetableHtml(filtered);
      };
      if (canEdit) {
        $('#add-tt').onclick = function () {
          openModal('Add lesson',
            selectField('Day', 'dayOfWeek', ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'].map(function (d) { return { value: d, label: d }; }), 'Monday', true) +
            field('Start time', 'startTime', '08:00', 'time', true) +
            field('End time', 'endTime', '08:45', 'time', true) +
            selectField('Class', 'classId', c.classes.map(function (cl) { return { value: cl.id, label: cl.name }; }), null, true) +
            selectField('Subject (grade + year)', 'gradeSubjectId', c.gradeSubjects.map(function (gs) { return { value: gs.id, label: gradeSubjectLabel(gs) }; }), null, true) +
            selectField('Teacher', 'teacherId', c.teachers.filter(function (t) { return t.isActive; }).map(function (t) { return { value: t.id, label: t.fullName }; }), null, true) +
            field('Room', 'room', 'Room 101'),
            async function (data) {
              try {
                await api.createTimetable({ dayOfWeek: data.dayOfWeek, startTime: data.startTime, endTime: data.endTime, classId: Number(data.classId), gradeSubjectId: Number(data.gradeSubjectId), teacherId: Number(data.teacherId), room: data.room });
                closeModal(); toast('Lesson added.', 'success'); renderTimetable();
              } catch (e) { toast(e.message, 'error'); }
            });
        };
        contentEl.querySelectorAll('[data-del]').forEach(function (b) {
          b.onclick = async function () {
            if (!confirmDlg('Delete this lesson?')) return;
            try { await api.deleteTimetable(b.dataset.del); toast('Deleted.', 'success'); renderTimetable(); }
            catch (e) { toast(e.message, 'error'); }
          };
        });
      }
    } catch (e) { showError(e.message); }
  }

  // ---------------------------------------------------------------- page: announcements
  async function renderAnnouncements() {
    contentEl.innerHTML = loadingHtml();
    try {
      var list = await api.listAnnouncements();
      state.cache.announcements = list;
      var canEdit = state.user.role === 'Admin';
      contentEl.innerHTML =
        (canEdit ? '<div class="toolbar"><span class="spacer"></span><button class="btn" id="add-ann">+ New announcement</button></div>' : '') +
        '<div class="card"><h2>Announcements</h2>' + announcementsHtml(list) + '</div>' +
        (canEdit ? '<div class="card"><h2>Manage</h2><div class="table-wrap"><table><thead><tr><th>Title</th><th>For</th><th>Date</th><th></th></tr></thead><tbody>' +
          list.map(function (a) {
            return '<tr><td><b>' + esc(a.title) + '</b></td><td>' + esc(a.targetRole) + '</td><td>' + esc(a.createdAt) + '</td>' +
              '<td><button class="btn small danger" data-del="' + a.id + '">Delete</button></td></tr>';
          }).join('') + '</tbody></table></div></div>' : '');
      if (canEdit) {
        $('#add-ann').onclick = function () {
          openModal('New announcement',
            field('Title', 'title', '', 'text', true) +
            '<div class="field"><label>Message</label><textarea name="body" rows="4" required></textarea></div>' +
            selectField('Audience', 'targetRole', ['All', 'Admin', 'Teacher', 'Student', 'Parent'].map(function (r) { return { value: r, label: r }; }), 'All', true),
            async function (data) {
              try { await api.createAnnouncements(data); closeModal(); toast('Published.', 'success'); renderAnnouncements(); }
              catch (e) { toast(e.message, 'error'); }
            });
        };
        contentEl.querySelectorAll('[data-del]').forEach(function (b) {
          b.onclick = async function () {
            if (!confirmDlg('Delete this announcement?')) return;
            try { await api.deleteAnnouncements(b.dataset.del); toast('Deleted.', 'success'); renderAnnouncements(); }
            catch (e) { toast(e.message, 'error'); }
          };
        });
      }
    } catch (e) { showError(e.message); }
  }

  // ---------------------------------------------------------------- page: reports
  async function renderReports() {
    contentEl.innerHTML = loadingHtml();
    try {
      var att = await api.reportAttendance();
      var grd = await api.reportGrades();
      contentEl.innerHTML =
        '<div class="card"><h2>Attendance rate per class</h2><div class="table-wrap"><table><thead><tr><th>Class</th><th>Records</th><th>Present</th><th>Absent</th><th>Late</th><th>Excused</th><th>Rate</th></tr></thead><tbody>' +
        att.map(function (r) {
          return '<tr><td><b>' + esc(r.className) + '</b></td><td>' + r.totalRecords + '</td><td>' + r.present + '</td><td>' + r.absent + '</td><td>' + r.late + '</td><td>' + r.excused + '</td><td><b>' + (r.attendanceRate === null ? '—' : r.attendanceRate + '%') + '</b></td></tr>';
        }).join('') + '</tbody></table></div></div>' +
        '<div class="card"><h2>Average grade per subject</h2><div class="table-wrap"><table><thead><tr><th>Subject</th><th>Grades</th><th>Average score</th><th>Max score</th></tr></thead><tbody>' +
        grd.map(function (r) {
          return '<tr><td><b>' + esc(r.subjectName) + '</b></td><td>' + r.gradesCount + '</td><td><b>' + (r.averageScore === null ? '—' : r.averageScore) + '</b></td><td>' + (r.maxScore === null ? '—' : r.maxScore) + '</td></tr>';
        }).join('') + '</tbody></table></div></div>' +
        '<p class="muted small">All numbers come from the reports API — nothing here is hardcoded.</p>';
    } catch (e) { showError(e.message); }
  }

  // ---------------------------------------------------------------- router & init
  var PAGES = {
    dashboard: renderDashboard,
    'academic-years': renderAcademicYears,
    stages: renderStages,
    subjects: renderSubjects,
    students: renderStudents,
    parents: renderParents,
    teachers: renderTeachers,
    classes: renderClasses,
    enrollments: renderEnrollments,
    assignments: renderAssignments,
    attendance: renderAttendance,
    grades: renderGrades,
    timetable: renderTimetable,
    announcements: renderAnnouncements,
    reports: renderReports,
  };
  function renderPage(page) {
    var fn = PAGES[page] || renderDashboard;
    fn();
  }
  window.__go = function (page) { go(page); };

  async function init() {
    $('#login-form').addEventListener('submit', function (e) {
      e.preventDefault();
      doLogin($('#login-email').value.trim(), $('#login-password').value);
    });
    $('#logout-btn').addEventListener('click', logout);
    await api.checkLive();
    if (api.user && api.token) {
      // Restore the previous session, but verify the token still works in live mode.
      state.user = api.user;
      $('#login-screen').classList.add('hidden');
      $('#app-screen').classList.remove('hidden');
      $('#user-name').textContent = api.user.fullName;
      $('#user-role').textContent = api.user.role + ' · ' + api.user.email;
      go('dashboard');
    } else {
      showLogin();
    }
    updateModeBadge();
  }
  document.addEventListener('DOMContentLoaded', init);
})();
