// School Management System — frontend SPA (vanilla JS, no build step).
// All data comes from the API (api.js) or the built-in demo store. Nothing is
// hardcoded into the pages: every table, card and dashboard reads live data.
(function () {
  'use strict';

  var $ = function (sel) { return document.querySelector(sel); };
  var contentEl = $('#page-content');
  var state = { user: null, page: null, pageParam: null, cache: {}, affairsPerms: null, pendingUserRole: null, deniedPage: null, unreadNotifs: 0 };

  // ---------------------------------------------------------------- affairs permission flags (spec contract)
  var DEFAULT_AFFAIRS_FLAGS = {
    CanCreateStudentAccount: true, CanCreateTeacherAccount: true, CanCreateParentAccount: true,
    CanCreateAffairsAccount: false, CanResetPassword: true, CanActivateDeactivate: true,
    CanAddGrades: false, CanEditStudents: false, CanDeleteStudents: false, CanDeleteAccounts: false,
  };
  var AFFAIRS_FLAG_LABELS = [
    { key: 'CanCreateStudentAccount', label: 'Create student accounts' },
    { key: 'CanCreateTeacherAccount', label: 'Create teacher accounts' },
    { key: 'CanCreateParentAccount', label: 'Create parent accounts' },
    { key: 'CanCreateAffairsAccount', label: 'Create Affairs accounts' },
    { key: 'CanResetPassword', label: 'Reset user passwords' },
    { key: 'CanActivateDeactivate', label: 'Activate / deactivate accounts' },
    { key: 'CanAddGrades', label: 'Add grades' },
    { key: 'CanEditStudents', label: 'Edit student records' },
    { key: 'CanDeleteStudents', label: 'Delete student records' },
    { key: 'CanDeleteAccounts', label: 'Delete user accounts' },
  ];
  function affairsFlags() {
    // Admin is never limited by flags; Affairs gets its stored flags merged
    // over the defaults; other roles get the defaults (their checks also test
    // the role, so the flags alone never grant them anything).
    if (state.user && state.user.role === 'Admin') {
      var all = {};
      Object.keys(DEFAULT_AFFAIRS_FLAGS).forEach(function (k) { all[k] = true; });
      return all;
    }
    return Object.assign({}, DEFAULT_AFFAIRS_FLAGS, state.affairsPerms || {});
  }
  function canAffairs(flag) {
    if (!state.user) return false;
    if (state.user.role === 'Admin') return true;
    return state.user.role === 'Affairs' && !!affairsFlags()[flag];
  }
  // Roles the signed-in operator may create accounts for (Admin: any role;
  // Affairs: only Student/Teacher/Parent and only with the matching flag).
  function creatableRoles() {
    if (!state.user) return [];
    if (state.user.role === 'Admin') return ['Student', 'Teacher', 'Parent', 'Affairs', 'Accountant', 'Admin'];
    if (state.user.role === 'Affairs') {
      var roles = [];
      if (canAffairs('CanCreateStudentAccount')) roles.push('Student');
      if (canAffairs('CanCreateTeacherAccount')) roles.push('Teacher');
      if (canAffairs('CanCreateParentAccount')) roles.push('Parent');
      return roles;
    }
    return [];
  }
  // Affairs flags are fetched once at login so menus and buttons reflect what
  // the Admin actually granted. A 403 (live backend may keep the endpoint
  // Admin-only) falls back to the contract defaults instead of breaking login.
  async function loadAffairsFlags() {
    state.affairsPerms = null;
    if (!state.user || state.user.role !== 'Affairs' || !state.user.id) return;
    try { state.affairsPerms = await api.getAffairsPermissions(state.user.id, { quiet403: true }); }
    catch (e) { state.affairsPerms = null; }
  }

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
    // A 403 already navigated to Access Denied via window.__smsForbidden
    // (fired inside api.request before the error reached this catch) — do not
    // overwrite that page with a generic error box.
    if (state.page === 'access-denied') return;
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
  function money(n) {
    return '<span class="money">' + Number(n || 0).toLocaleString('en-US') + ' EGP</span>';
  }
  // Plain-text money for contexts that escape their content (statCard sub-line).
  function moneyText(n) {
    return Number(n || 0).toLocaleString('en-US') + ' EGP';
  }
  function feeStatusBadge(s) {
    return { Paid: badge('Paid', 'green'), Partial: badge('Partial', 'amber'), Unpaid: badge('Unpaid', 'gray'), Overdue: badge('Overdue', 'red') }[s] || badge(s, 'gray');
  }
  function letterBadge(letter) {
    if (!letter) return '<span class="muted">—</span>';
    return '<span class="letter-badge letter-' + esc(letter) + '">' + esc(letter) + '</span>';
  }
  function resultsHtml(r) {
    if (!r) return '<p class="muted">No results yet.</p>';
    if (!r.subjects || !r.subjects.length) return '<p class="muted">No graded assessments yet, so there is no result to calculate.</p>';
    return '<p>Overall: <b>' + (r.overallPercentage === null ? '—' : r.overallPercentage + '%') + '</b> ' + letterBadge(r.letterGrade) +
      ' <span class="muted small">(' + r.assessmentCount + ' assessment' + (r.assessmentCount === 1 ? '' : 's') + ' · A ≥ 90%, B ≥ 80%, C ≥ 70%, D ≥ 60%, F &lt; 60%)</span></p>' +
      '<div class="table-wrap"><table><thead><tr><th>Subject</th><th>Average</th><th>Grade</th><th>Assessments</th><th>Score</th></tr></thead><tbody>' +
      r.subjects.map(function (s) {
        return '<tr><td><b>' + esc(s.subjectName) + '</b></td><td><b>' + s.percentage + '%</b></td><td>' + letterBadge(s.letterGrade) + '</td><td>' + s.assessmentCount + '</td><td>' + s.totalScore + ' / ' + s.totalMaxScore + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function notificationsHtml(list, withActions) {
    if (!list || !list.length) return '<p class="muted">No notifications yet. Absence alerts and school messages will appear here.</p>';
    return list.map(function (n) {
      return '<div class="notif-row' + (n.isRead ? '' : ' unread') + '"><h4>' + esc(n.title) + ' ' + badge(n.type, n.type === 'Absence' ? 'red' : 'blue') + (n.isRead ? '' : ' ' + badge('New', 'amber')) + '</h4>' +
        '<p>' + esc(n.body) + '</p><div class="meta">' + esc(String(n.createdAt || '').slice(0, 10)) + '</div>' +
        (withActions && !n.isRead ? '<div style="margin-top:8px"><button class="btn small secondary" data-read-notif="' + n.id + '">Mark as read</button></div>' : '') +
        '</div>';
    }).join('');
  }
  // Topbar bell + nav badge unread count (Parent/Student/Admin only).
  async function refreshNotifBadge() {
    var bell = $('#notif-bell');
    var countEl = $('#notif-count');
    if (!bell || !state.user || !['Admin', 'Student', 'Parent'].includes(state.user.role)) {
      if (bell) bell.classList.add('hidden');
      return;
    }
    bell.classList.remove('hidden');
    try {
      var list = await api.listNotifications({ quiet403: true });
      state.unreadNotifs = list.filter(function (n) { return !n.isRead; }).length;
    } catch (e) { state.unreadNotifs = 0; }
    if (countEl) {
      countEl.textContent = state.unreadNotifs;
      countEl.classList.toggle('hidden', state.unreadNotifs === 0);
    }
    renderNav();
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
  // Load only what the current role needs, and tolerate a 403 on any single
  // resource (a role that may not read e.g. parents must not get a blank
  // page because one lookup failed). Each fetch is quiet403 so the Access
  // Denied navigation does not fire for these expected denials.
  var ROLE_RESOURCES = {
    Admin: ['years', 'stages', 'grades', 'subjects', 'gradeSubjects', 'students', 'parents', 'studentParents', 'teachers', 'classes', 'enrollments', 'assignments', 'announcements'],
    Affairs: ['years', 'stages', 'grades', 'subjects', 'gradeSubjects', 'students', 'parents', 'studentParents', 'teachers', 'classes', 'enrollments', 'assignments', 'announcements'],
    Teacher: ['years', 'stages', 'grades', 'subjects', 'gradeSubjects', 'students', 'classes', 'enrollments', 'assignments', 'announcements'],
    Student: ['years', 'stages', 'grades', 'subjects', 'gradeSubjects', 'students', 'classes', 'enrollments', 'assignments', 'announcements'],
    Parent: ['years', 'stages', 'grades', 'subjects', 'gradeSubjects', 'students', 'studentParents', 'classes', 'enrollments', 'announcements'],
    Accountant: ['years', 'stages', 'grades', 'subjects', 'gradeSubjects', 'students', 'classes', 'announcements'],
  };
  var LOAD_FETCHERS = {
    years: function () { return api.listAcademicYears(null, { quiet403: true }); },
    stages: function () { return api.listStages(null, { quiet403: true }); },
    grades: function () { return api.listGradeLevels(null, { quiet403: true }); },
    subjects: function () { return api.listSubjects(null, { quiet403: true }); },
    gradeSubjects: function () { return api.listGradeSubjects(null, { quiet403: true }); },
    students: function () { return api.listStudents(null, { quiet403: true }); },
    parents: function () { return api.listParents(null, { quiet403: true }); },
    studentParents: function () { return api.listStudentParents(null, { quiet403: true }); },
    teachers: function () { return api.listTeachers(null, { quiet403: true }); },
    classes: function () { return api.listClasses(null, { quiet403: true }); },
    enrollments: function () { return api.listEnrollments(null, { quiet403: true }); },
    assignments: function () { return api.listAssignments(null, { quiet403: true }); },
    announcements: function () { return api.listAnnouncements(null, { quiet403: true }); },
  };
  function safeList(promise) {
    return promise.catch(function (e) { if (e && e.status === 403) return []; throw e; });
  }
  async function loadAll() {
    var c = state.cache;
    var keys = ROLE_RESOURCES[state.user.role] || ROLE_RESOURCES.Admin;
    var results = await Promise.all(keys.map(function (k) { return safeList(LOAD_FETCHERS[k]()); }));
    keys.forEach(function (k, i) { c[k] = results[i] || []; });
    c.activeYear = (c.years || []).find(function (y) { return y.status === 'Active'; }) || (c.years || [])[0];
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
      { id: 'dashboard', title: 'Dashboard', icon: '▦', roles: ['Admin', 'Teacher', 'Student', 'Parent', 'Affairs', 'Accountant'] },
      { id: 'announcements', title: 'Announcements', icon: '✉', roles: ['Admin', 'Teacher', 'Student', 'Parent', 'Affairs'] },
      { id: 'notifications', title: 'Notifications', icon: '🔔', roles: ['Admin', 'Student', 'Parent'] },
      { id: 'reports', title: 'Reports', icon: '▤', roles: ['Admin', 'Teacher', 'Accountant'] },
      { id: 'users', title: 'User Accounts', icon: '⚿', roles: ['Admin', 'Affairs'] },
      { id: 'settings', title: 'Settings', icon: '⚙', roles: ['Admin'] },
      { id: 'profile', title: 'My Profile', icon: '◉', roles: ['Admin', 'Teacher', 'Student', 'Parent', 'Affairs'] },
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
      { id: 'results', title: 'Results', icon: '🎓', roles: ['Admin', 'Teacher', 'Student', 'Parent'] },
    ] },
    { group: 'Finance', items: [
      { id: 'fees', title: 'Fees & Payments', icon: '💰', roles: ['Admin', 'Accountant', 'Student', 'Parent'] },
    ] },
  ];
  var PAGE_TITLES = {};
  NAV.forEach(function (g) { g.items.forEach(function (it) { PAGE_TITLES[it.id] = it.title; }); });
  PAGE_TITLES['users-new'] = 'Create User Account';
  PAGE_TITLES['access-denied'] = 'Access Denied';

  function renderNav() {
    var role = state.user.role;
    var html = '';
    NAV.forEach(function (g) {
      var items = g.items.filter(function (it) { return it.roles.includes(role); });
      if (!items.length) return;
      html += '<div class="nav-group">' + esc(g.group) + '</div>';
      items.forEach(function (it) {
        html += '<button class="nav-item' + ((state.page === it.id || (state.page === 'users-new' && it.id === 'users')) ? ' active' : '') + '" data-page="' + it.id + '">' +
          '<span class="ico">' + it.icon + '</span>' + esc(it.title) +
          (it.id === 'notifications' && state.unreadNotifs > 0 ? '<span class="nav-badge">' + state.unreadNotifs + '</span>' : '') + '</button>';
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

  // go('students/5') opens the student profile; go('users/new') the create form.
  // Role-gated pages redirect to Access Denied instead of rendering.
  function canOpenPage(base, param) {
    var role = state.user ? state.user.role : null;
    if (!role) return false;
    if (base === 'access-denied') return true;
    if (base === 'students' && param) return true; // ownership is checked in the profile page (and by the server)
    if (base === 'teachers' && param) return ['Admin', 'Teacher', 'Affairs'].includes(role);
    // Creating accounts needs an actual creation permission, not just the
    // role: Admin can always create; Affairs only when the Admin granted at
    // least one account-creation flag (checked again in renderUserNew).
    if (base === 'users-new') {
      if (role === 'Admin') return true;
      return role === 'Affairs' && creatableRoles().length > 0;
    }
    var found = null;
    NAV.forEach(function (g) { g.items.forEach(function (it) { if (it.id === base) found = it; }); });
    if (!found) return base === 'dashboard';
    return found.roles.includes(role);
  }
  // Split 'users/new' / 'students/5' into a page id + param. Two-segment
  // routes whose combined id is a real page (users/new -> users-new) resolve
  // to that page; plain ids (students/5, teachers/5) keep the param for the
  // profile renderer.
  function normalizePage(page) {
    var parts = String(page).split('/');
    var base = parts[0];
    var param = parts.length > 1 ? parts.slice(1).join('/') : null;
    if (param && PAGES[base + '-' + param]) { base = base + '-' + param; param = null; }
    return { base: base, param: param };
  }
  function go(page) {
    var n = normalizePage(page);
    var base = n.base;
    var param = n.param;
    // Re-navigating to the page already shown is a no-op. Without this, a
    // second navigation to Access Denied (a late hashchange, a second 403)
    // would wipe state.deniedPage and the message would lose what was denied.
    // It also fixes the original dead-button symptom at its root: go('users/new')
    // used to resolve to base 'users' and re-render the Users list, so the
    // create form (registered as 'users-new') was unreachable.
    if (base === state.page && param === state.pageParam) return;
    if (!canOpenPage(base, param)) {
      state.deniedPage = page;
      base = 'access-denied'; param = null;
    } else {
      state.deniedPage = null;
    }
    state.page = base;
    state.pageParam = param;
    $('#page-title').textContent = PAGE_TITLES[base] || base;
    renderNav();
    updateModeBadge();
    syncHash();
    renderPage(base, param);
  }
  // Keep the address bar in sync with the current page (deep links like
  // #/users/new). replaceState fires no hashchange event, so the listener
  // below only runs for genuine hash changes (typed links, back button).
  function syncHash() {
    try {
      var h = '#/' + state.page + (state.pageParam ? '/' + state.pageParam : '');
      if (window.history && history.replaceState && location.hash !== h) history.replaceState(null, '', h);
    } catch (e) { /* non-browser env — ignore */ }
  }
  // Page id for the current address-bar hash, or 'dashboard' when the hash
  // is empty or names no known page.
  function pageIdFromHash() {
    var h = (location.hash || '').replace(/^#\/?/, '');
    if (!h) return 'dashboard';
    var parts = h.split('/');
    var base = parts[0];
    var param = parts.length > 1 ? parts.slice(1).join('/') : null;
    if (param && PAGES[base + '-' + param]) return h;
    if (PAGES[base]) return h;
    return 'dashboard';
  }
  // Human-readable "who may open this page" text for the Access Denied page.
  function requiredRolesText(page) {
    var parts = String(page).split('/');
    var base = parts[0];
    if (base === 'users' && parts[1] === 'new') return 'Admin, or Student Affairs with an account-creation permission granted by the Admin';
    var found = null;
    NAV.forEach(function (g) { g.items.forEach(function (it) { if (it.id === base) found = it; }); });
    if (found) return found.roles.join(', ');
    return null;
  }

  // ---------------------------------------------------------------- login
  function showLogin() {
    $('#login-screen').classList.remove('hidden');
    $('#app-screen').classList.add('hidden');
    var fs = $('#forgot-screen');
    if (fs) fs.classList.add('hidden');
    var list = $('#demo-accounts-list');
    list.innerHTML = DemoStore.demoAccounts.map(function (a) {
      return '<div class="acct"><span><b>' + esc(a.role) + '</b><br><code>' + esc(a.email) + ' / ' + esc(a.password) + '</code></span>' +
        '<button type="button" class="btn small secondary" data-email="' + esc(a.email) + '" data-pass="' + esc(a.password) + '">Log in</button></div>';
    }).join('');
    list.querySelectorAll('button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        // Fill the form fields too, so the user can see what was attempted.
        var em = $('#login-email'); if (em) em.value = btn.dataset.email;
        var pw = $('#login-password'); if (pw) pw.value = btn.dataset.pass;
        doLogin(btn.dataset.email, btn.dataset.pass);
      });
    });
  }
  async function enterApp(user) {
    state.user = user;
    // Fresh session: drop the previous role's cached data and rendered page,
    // otherwise go() sees "already on this page" and keeps the old role's
    // dashboard and sidebar until the user navigates away and back.
    state.cache = {}; state.page = null; state.pageParam = null; state.deniedPage = null;
    $('#login-screen').classList.add('hidden');
    $('#app-screen').classList.remove('hidden');
    $('#user-name').textContent = user.fullName;
    $('#user-role').textContent = user.role + ' · ' + user.email;
    await loadAffairsFlags();
    refreshNotifBadge();
    // Land on the deep link from the address bar when there is one
    // (#/users/new); otherwise the dashboard. A denied deep link shows
    // Access Denied instead of silently landing on the dashboard.
    go(pageIdFromHash());
  }
  async function doLogin(email, password) {
    var errEl = $('#login-error');
    errEl.classList.add('hidden');
    var btn = $('#login-btn');
    btn.disabled = true; btn.textContent = 'Logging in…';
    try {
      var user = await api.login(email, password);
      await enterApp(user);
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
    state.user = null; state.cache = {}; state.affairsPerms = null; state.pendingUserRole = null; state.unreadNotifs = 0;
    var bell = $('#notif-bell'); if (bell) bell.classList.add('hidden');
    showLogin();
  }

  // ---------------------------------------------------------------- forgot password (login screen)
  function showForgot() {
    $('#login-screen').classList.add('hidden');
    $('#forgot-screen').classList.remove('hidden');
    $('#forgot-error').classList.add('hidden');
  }
  async function doForgot(email) {
    var errEl = $('#forgot-error');
    errEl.classList.add('hidden');
    try {
      var res = await api.forgotPassword(email);
      $('#reset-form').classList.remove('hidden');
      if (res && res.resetToken) {
        // Demo mode shows the token on screen (marked demo-only). In live mode
        // the backend emails it instead, so no token comes back here.
        $('#forgot-token-box').classList.remove('hidden');
        $('#forgot-token-value').textContent = res.resetToken;
        $('#reset-token').value = res.resetToken;
        $('#forgot-sent-note').textContent = 'Demo only: the token above was generated for this demo. It expires in 1 hour.';
      } else {
        $('#forgot-token-box').classList.add('hidden');
        $('#forgot-sent-note').textContent = 'If an account exists for this email, a reset token was sent to it. Paste the token below.';
      }
      toast('Reset token ready — enter it below with a new password.', 'success');
    } catch (e) {
      errEl.textContent = e.message || 'Could not send a reset token.';
      errEl.classList.remove('hidden');
    }
  }
  async function doReset(token, newPassword, confirmPassword) {
    var errEl = $('#reset-error');
    errEl.classList.add('hidden');
    if (newPassword !== confirmPassword) {
      errEl.textContent = 'The new passwords do not match.';
      errEl.classList.remove('hidden');
      return;
    }
    try {
      await api.resetPassword(token, newPassword);
      showLogin();
      toast('Password reset. Log in with your new password.', 'success');
    } catch (e) {
      errEl.textContent = e.message || 'Could not reset the password.';
      errEl.classList.remove('hidden');
    }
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
          statCard('Total Parents', (d.totalParents !== undefined && d.totalParents !== null ? d.totalParents : (state.cache.parents || []).length), 'Registered parents') +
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
        // --- My profile + My students + Grade management
        var teacherRec = byId(state.cache.teachers, state.user.linkedId);
        var myClassIds = t.myClasses.map(function (c) { return c.id; });
        var myStudents = (state.cache.enrollments || []).filter(function (e) { return myClassIds.includes(e.classId) && e.status === 'Active'; })
          .map(function (e) { return byId(state.cache.students, e.studentId); }).filter(Boolean)
          .filter(function (s, i, arr) { return arr.indexOf(s) === i; });
        var myAssessments = [], myGrades = [];
        try { myAssessments = (await api.listAssessments(null, { quiet403: true })).filter(function (a) { return myClassIds.includes(a.classId); }); } catch (e) { myAssessments = []; }
        try { myGrades = await api.listGrades(null, { quiet403: true }); } catch (e) { myGrades = []; }
        contentEl.innerHTML +=
          '<div class="grid-2"><div class="card"><h2>My profile</h2>' +
          '<p><b>' + esc(state.user.fullName) + '</b></p>' +
          '<p class="muted">' + esc(state.user.email) + '</p>' +
          (teacherRec ? '<p class="muted">Phone: ' + esc(teacherRec.phoneNumber || '—') + ' · Hired ' + esc(teacherRec.hireDate || '—') + '</p>' : '') +
          '<p style="margin-top:10px"><button class="btn secondary" onclick="window.__go(\'teachers/' + state.user.linkedId + '\')">View full profile</button></p></div>' +
          '<div class="card"><h2>My students</h2>' +
          (myStudents.length ? myStudents.map(function (s) {
            return '<div class="list-row"><span><b>' + esc(s.fullName) + '</b> <span class="muted small">ID ' + s.id + '</span></span><button class="btn small secondary" onclick="window.__go(\'students/' + s.id + '\')">View</button></div>';
          }).join('') : '<p class="muted">No students in your classes yet.</p>') +
          '</div></div>' +
          '<div class="card"><h2>Grade management</h2>' +
          (myAssessments.length ? myAssessments.map(function (a) {
            var enrIds = (state.cache.enrollments || []).filter(function (e) { return e.classId === a.classId && e.status === 'Active'; }).map(function (e) { return e.id; });
            var graded = myGrades.filter(function (g) { return g.assessmentId === a.id; }).length;
            return '<div class="list-row"><span><b>' + esc(a.name) + '</b> · Class ' + esc(nameOf(state.cache.classes, a.classId)) + ' · Max ' + esc(a.maxScore) + '</span><span class="muted small">' + graded + ' / ' + enrIds.length + ' graded</span></div>';
          }).join('') : '<p class="muted">No assessments yet.</p>') +
          '<div style="margin-top:12px"><button class="btn" onclick="window.__go(\'grades\')">Open Exams &amp; Grades</button></div></div>';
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
        // --- Attendance records (from the dashboard payload when present,
        // otherwise from the role-scoped attendance list)
        var sRecs = s.myAttendance || s.attendanceRecords || [];
        if (!sRecs.length) {
          try {
            var enrS = (state.cache.enrollments || []).find(function (e) { return e.studentId === state.user.linkedId && e.status === 'Active'; });
            var allAttS = await api.listAttendance(null, { quiet403: true });
            if (enrS) sRecs = allAttS.filter(function (a) { return a.studentEnrollmentId === enrS.id; });
          } catch (e) { /* leave empty */ }
        }
        sRecs = sRecs.slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
        contentEl.innerHTML += '<div class="card"><h2>My attendance records</h2>' +
          (sRecs.length ? '<div class="table-wrap"><table><thead><tr><th>Date</th><th>Status</th></tr></thead><tbody>' +
            sRecs.slice(0, 10).map(function (a) { return '<tr><td>' + esc(a.date) + '</td><td>' + attBadge(a.status) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
            (sRecs.length > 10 ? '<p class="muted small">Showing the latest 10 of ' + sRecs.length + ' records.</p>' : '')
            : '<p class="muted">No attendance records yet.</p>') + '</div>';
        // --- My results (calculated percentages + letter grade) and my fees
        var myResult = null, myFees = [];
        try { myResult = await api.reportResults(state.user.linkedId); } catch (e) { myResult = null; }
        try { myFees = await api.listFees(null, { quiet403: true }); } catch (e) { myFees = []; }
        contentEl.innerHTML += '<div class="grid-2"><div class="card"><h2>My results</h2>' + resultsHtml(myResult) +
          '<div style="margin-top:12px"><button class="btn secondary" onclick="window.__go(\'results\')">Open Results</button></div></div>' +
          '<div class="card"><h2>My fees</h2>' +
          (myFees.length ? myFees.map(function (f) {
            return '<div class="list-row"><span><b>' + esc(f.title) + '</b><br><span class="muted small">Due ' + esc(f.dueDate) + ' · Paid ' + money(f.paidAmount) + ' of ' + money(f.amount) + '</span></span><span>' + feeStatusBadge(f.status) + '<br><span class="muted small">Remaining ' + money(f.remaining) + '</span></span></div>';
          }).join('') : '<p class="muted">No fees recorded for you yet.</p>') +
          '<div style="margin-top:12px"><button class="btn secondary" onclick="window.__go(\'fees\')">Open Fees &amp; Payments</button></div></div></div>';
      } else if (role === 'Parent') {
        var p = await api.dashboard('parent');
        var parentRec = byId(state.cache.parents, state.user.linkedId);
        var allAttP = [];
        try { allAttP = await api.listAttendance(null, { quiet403: true }); } catch (e) { allAttP = []; }
        var myNotifs = [], childFees = [], childResults = {};
        try { myNotifs = await api.listNotifications({ quiet403: true }); } catch (e) { myNotifs = []; }
        try { childFees = await api.listFees(null, { quiet403: true }); } catch (e) { childFees = []; }
        for (var ci = 0; ci < p.children.length; ci++) {
          try { childResults[p.children[ci].student.id] = await api.reportResults(p.children[ci].student.id); } catch (e) { childResults[p.children[ci].student.id] = null; }
        }
        contentEl.innerHTML = '<div class="card"><h2>My profile</h2>' +
          '<p><b>' + esc(state.user.fullName) + '</b></p>' +
          '<p class="muted">' + esc(state.user.email) + (parentRec && parentRec.phoneNumber ? ' · ' + esc(parentRec.phoneNumber) : '') + '</p>' +
          (parentRec && parentRec.address ? '<p class="muted">' + esc(parentRec.address) + '</p>' : '') +
          '<p style="margin-top:8px">Children linked: <b>' + p.children.length + '</b></p></div>' +
          '<div class="card"><h2>My children</h2><p class="muted">You only see your own children. The backend checks this on every request.</p></div>' +
          (p.children.length ? p.children.map(function (ch) {
            var enrP = (state.cache.enrollments || []).find(function (e) { return e.studentId === ch.student.id && e.status === 'Active'; });
            var chRecs = enrP ? allAttP.filter(function (a) { return a.studentEnrollmentId === enrP.id; }).slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); }) : [];
            return '<div class="card"><h2>' + esc(ch.student.fullName) + ' <span class="muted small">(' + esc(ch.relationshipType) + ')</span></h2>' +
              '<p>Class: <b>' + esc(ch.myClass ? ch.myClass.name : 'Not enrolled') + '</b> · Attendance rate: <b>' + (ch.attendanceRate === null ? '—' : ch.attendanceRate + '%') + '</b></p>' +
              '<h3 style="margin-top:14px">Grades</h3>' +
              (ch.grades.length ? '<div class="table-wrap"><table><thead><tr><th>Assessment</th><th>Score</th></tr></thead><tbody>' +
                ch.grades.map(function (g) { return '<tr><td>' + esc(g.assessment ? g.assessment.name : '—') + '</td><td><b>' + esc(g.score) + '</b> / ' + esc(g.assessment ? g.assessment.maxScore : '—') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="muted">No grades yet.</p>') +
              '<h3 style="margin-top:14px">Attendance records</h3>' +
              (chRecs.length ? '<div class="table-wrap"><table><thead><tr><th>Date</th><th>Status</th></tr></thead><tbody>' +
                chRecs.slice(0, 5).map(function (a) { return '<tr><td>' + esc(a.date) + '</td><td>' + attBadge(a.status) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
                (chRecs.length > 5 ? '<p class="muted small">Showing the latest 5 of ' + chRecs.length + ' records.</p>' : '')
                : '<p class="muted">No attendance records yet.</p>') +
              '<h3 style="margin-top:14px">Results</h3>' + resultsHtml(childResults[ch.student.id]) +
              '<h3 style="margin-top:14px">Fees</h3>' +
              (childFees.filter(function (f) { return f.studentId === ch.student.id; }).length
                ? childFees.filter(function (f) { return f.studentId === ch.student.id; }).map(function (f) {
                    return '<div class="list-row"><span><b>' + esc(f.title) + '</b><br><span class="muted small">Due ' + esc(f.dueDate) + ' · Paid ' + money(f.paidAmount) + ' of ' + money(f.amount) + '</span></span><span>' + feeStatusBadge(f.status) + '<br><span class="muted small">Remaining ' + money(f.remaining) + '</span></span></div>';
                  }).join('')
                : '<p class="muted">No fees recorded yet.</p>') +
              '<h3 style="margin-top:14px">Timetable</h3>' + timetableHtml(ch.timetable) +
              '</div>';
          }).join('') : '<p class="muted">No children linked to your account.</p>') +
          '<div class="card"><h2>Notifications</h2>' + notificationsHtml(myNotifs.slice(0, 5), false) +
          '<div style="margin-top:10px"><button class="btn secondary" onclick="window.__go(\'notifications\')">Open notifications</button></div>' +
          '<h3 style="margin-top:16px">Announcements</h3>' + announcementsHtml(state.cache.announcements) + '</div>';
      } else if (role === 'Accountant') {
        var acc = await api.dashboard('accountant');
        contentEl.innerHTML =
          '<div class="stat-grid">' +
          statCard('Total Fees Due', money(acc.totalDue), acc.feesCount + ' active fees') +
          statCard('Collected', money(acc.totalCollected), acc.paidCount + ' fully paid') +
          statCard('Outstanding', money(acc.outstanding), acc.partialCount + ' partial · ' + acc.unpaidCount + ' unpaid') +
          statCard('Overdue Fees', acc.overdueCount, moneyText(acc.overdueAmount) + ' overdue') +
          '</div>' +
          '<div class="grid-2"><div class="card"><h2>Recent payments</h2>' +
          (acc.recentPayments && acc.recentPayments.length ? acc.recentPayments.map(function (p) {
            return '<div class="list-row"><span><b>' + esc(p.studentName) + '</b> · ' + esc(p.feeTitle) + '<br><span class="muted small">' + esc(p.paymentDate) + ' · ' + esc(p.method) + (p.reference ? ' · ' + esc(p.reference) : '') + '</span></span><b>' + money(p.amount) + '</b></div>';
          }).join('') : '<p class="muted">No payments recorded yet.</p>') +
          '</div><div class="card"><h2>Quick actions</h2>' +
          '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
          '<button class="btn" onclick="window.__go(\'fees\')">Fees &amp; Payments</button>' +
          '<button class="btn secondary" onclick="window.__go(\'reports\')">Reports</button>' +
          '</div><p class="muted" style="margin-top:12px">Record payments, chase overdue balances and export fee reports from here. Student and grade records are read-only for the Accountant role.</p></div></div>';
      } else if (role === 'Affairs') {
        var f = await api.dashboard('affairs');
        // Recent account creations: prefer the dashboard payload, fall back to
        // the users list (newest first by creation date, then by id).
        var recent = f.recentAccountCreations || null;
        if (!recent) {
          try {
            var allUsers = await api.listUsers({ quiet403: true });
            recent = allUsers.filter(function (u) { return u.createdAt; }).sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); }).slice(0, 5);
            if (!recent.length) recent = allUsers.slice().sort(function (a, b) { return b.id - a.id; }).slice(0, 5);
          } catch (e) { recent = []; }
        }
        var quickBtns = '';
        if (canAffairs('CanCreateStudentAccount')) quickBtns += '<button class="btn" onclick="window.__newUser(\'Student\')">Create student account</button>';
        if (canAffairs('CanCreateTeacherAccount')) quickBtns += '<button class="btn" onclick="window.__newUser(\'Teacher\')">Create teacher account</button>';
        if (canAffairs('CanCreateParentAccount')) quickBtns += '<button class="btn" onclick="window.__newUser(\'Parent\')">Create parent account</button>';
        if (!quickBtns) quickBtns = '<p class="muted">The Admin has not granted you permission to create accounts yet.</p>';
        contentEl.innerHTML =
          '<div class="stat-grid">' +
          statCard('Total Students', f.totalStudents, 'Active students in the school') +
          statCard('Active Enrollments', f.activeEnrollments, 'Students placed in a class') +
          statCard('Students Without a Class', f.unenrolledStudents, 'Active students not enrolled yet') +
          '</div>' +
          '<div class="grid-2"><div class="card"><h2>Create accounts</h2>' +
          '<div style="display:flex;gap:10px;flex-wrap:wrap">' + quickBtns + '</div>' +
          '<p class="muted" style="margin-top:10px">Only the account types the Admin allowed you to create are shown here.</p></div>' +
          '<div class="card"><h2>Search student</h2><p class="muted">Search by student ID or name.</p>' +
          '<div class="toolbar">' + searchBox('aff-q', 'Student ID or name…') + '<button class="btn secondary" id="aff-search">Search</button></div>' +
          '<div id="aff-results"><p class="muted small">Type a name or an ID and press Search.</p></div></div></div>' +
          '<div class="grid-2"><div class="card"><h2>Recent account creations</h2>' +
          (recent && recent.length ? recent.map(function (u) {
            return '<div class="list-row"><span><b>' + esc(u.name || u.fullName) + '</b> · ' + esc(u.role) + '<br><span class="muted small">' + esc(u.email) + '</span></span><span class="muted small">' + esc(u.createdAt || '') + '</span></div>';
          }).join('') : '<p class="muted">No accounts created yet.</p>') +
          '</div><div class="card"><h2>Quick actions</h2>' +
          '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
          '<button class="btn secondary" onclick="window.__go(\'students\')">Students</button>' +
          '<button class="btn secondary" onclick="window.__go(\'enrollments\')">Enroll student</button>' +
          '<button class="btn secondary" onclick="window.__go(\'users\')">User accounts</button>' +
          '</div></div></div>';
        var runAffSearch = function () {
          var q = ($('#aff-q').value || '').trim().toLowerCase();
          var box = $('#aff-results');
          if (!q) { box.innerHTML = '<p class="muted small">Type a name or an ID and press Search.</p>'; return; }
          var hits = (state.cache.students || []).filter(function (s) { return String(s.id) === q || s.fullName.toLowerCase().includes(q); });
          box.innerHTML = hits.length ? hits.map(function (s) {
            return '<div class="list-row"><span><b>' + esc(s.fullName) + '</b> <span class="muted small">ID ' + s.id + '</span></span><button class="btn small secondary" onclick="window.__go(\'students/' + s.id + '\')">View profile</button></div>';
          }).join('') : '<p class="muted">No student matches "' + esc(q) + '".</p>';
        };
        $('#aff-search').onclick = runAffSearch;
        $('#aff-q').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); runAffSearch(); } });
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
  async function renderStudents(param) {
    if (param) { renderStudentProfile(param); return; }
    contentEl.innerHTML = loadingHtml();
    try {
      await loadAll();
      var c = state.cache;
      var canEdit = state.user.role === 'Admin' || state.user.role === 'Affairs';
      contentEl.innerHTML =
        '<div class="toolbar">' + searchBox('q', 'Search by ID or name…') + '<span class="spacer"></span>' +
        (canEdit ? '<button class="btn" id="add-student">+ New student</button>' : '') + '</div>' +
        '<div class="card"><div class="table-wrap"><table id="tbl"><thead><tr><th>ID</th><th>Name</th><th>Date of birth</th><th>Gender</th><th>Phone</th><th>Class</th><th>Status</th><th></th></tr></thead><tbody>' +
        c.students.map(function (s) {
          var enr = c.enrollments.find(function (e) { return e.studentId === s.id && e.status === 'Active'; });
          return '<tr><td>' + s.id + '</td><td><button class="row-link" data-view-student="' + s.id + '">' + esc(s.fullName) + '</button></td><td>' + esc(s.dateOfBirth) + '</td><td>' + esc(s.gender) + '</td><td>' + esc(s.phoneNumber || '—') + '</td>' +
            '<td>' + esc(enr ? nameOf(c.classes, enr.classId) : '—') + '</td><td>' + statusBadge(s.isActive) + '</td>' +
            '<td style="white-space:nowrap">' + (canEdit
              ? '<button class="btn small secondary" data-edit="' + s.id + '">Edit</button> ' +
                '<button class="btn small ' + (s.isActive ? 'secondary' : '') + '" data-toggle="' + s.id + '">' + (s.isActive ? 'Deactivate' : 'Activate') + '</button>'
              : '<span class="muted small">View only</span>') + '</td></tr>';
        }).join('') + '</tbody></table></div></div>' +
        '<p class="muted small">Click a student name to open their full profile (personal info, attendance, grades, timetable). Deactivating a student keeps all their old records — it does not delete history. A student can have only one active enrollment per academic year.</p>';
      filterRows('q', 'tbl');
      contentEl.querySelectorAll('[data-view-student]').forEach(function (b) { b.onclick = function () { go('students/' + b.dataset.viewStudent); }; });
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
  function studentForm(s, onDone) {
    var done = onDone || renderStudents;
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
          closeModal(); toast('Saved.', 'success'); done();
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
  async function renderTeachers(param) {
    if (param) { renderTeacherProfile(param); return; }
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
          return '<tr><td><button class="row-link" data-view-teacher="' + t.id + '">' + esc(t.fullName) + '</button></td><td>' + esc(t.phoneNumber) + '</td><td>' + esc(t.hireDate) + '</td>' +
            '<td>' + (subs.length ? esc(subs.join(', ')) : '<span class="muted">—</span>') + '</td><td>' + statusBadge(t.isActive) + '</td>' +
            '<td style="white-space:nowrap"><button class="btn small secondary" data-edit="' + t.id + '">Edit</button> ' +
            '<button class="btn small secondary" data-toggle="' + t.id + '">' + (t.isActive ? 'Deactivate' : 'Activate') + '</button></td></tr>';
        }).join('') + '</tbody></table></div></div>' +
        '<p class="muted small">Click a teacher name to open their full profile (assigned classes, students, schedule). Phone numbers must be unique. Deactivating a teacher keeps their history; their active assignments should be ended first.</p>';
      filterRows('q', 'tbl');
      contentEl.querySelectorAll('[data-view-teacher]').forEach(function (b) { b.onclick = function () { go('teachers/' + b.dataset.viewTeacher); }; });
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
  function teacherForm(t, onDone) {
    var done = onDone || renderTeachers;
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
          closeModal(); toast('Saved.', 'success'); done();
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
            selectField('Audience', 'targetRole', ['All', 'Admin', 'Teacher', 'Student', 'Parent', 'Affairs', 'Accountant'].map(function (r) { return { value: r, label: r }; }), 'All', true),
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

  // ---------------------------------------------------------------- page: fees & payments
  var feeFilter = { q: '', status: '', classId: '' };
  async function renderFees() {
    contentEl.innerHTML = loadingHtml();
    try {
      await loadAll();
      var c = state.cache;
      var canManage = state.user.role === 'Admin' || state.user.role === 'Accountant';
      var fees = await api.listFees();
      var totalDue = fees.filter(function (f) { return f.isActive !== false; }).reduce(function (s, f) { return s + Number(f.amount); }, 0);
      var collected = fees.filter(function (f) { return f.isActive !== false; }).reduce(function (s, f) { return s + Number(f.paidAmount); }, 0);
      var overdue = fees.filter(function (f) { return f.status === 'Overdue' && f.isActive !== false; });
      var shown = fees.filter(function (f) {
        if (feeFilter.status && f.status !== feeFilter.status) return false;
        if (feeFilter.classId && f.classId !== Number(feeFilter.classId)) return false;
        if (feeFilter.q && !(f.studentName + ' ' + f.title + ' ' + f.className).toLowerCase().includes(feeFilter.q.toLowerCase())) return false;
        return true;
      });
      contentEl.innerHTML =
        '<div class="stat-grid">' +
        statCard('Total Due', money(totalDue), fees.length + ' fees') +
        statCard('Collected', money(collected), fees.filter(function (f) { return f.status === 'Paid'; }).length + ' fully paid') +
        statCard('Outstanding', money(totalDue - collected), 'Still to collect') +
        statCard('Overdue', overdue.length, moneyText(overdue.reduce(function (s, f) { return s + f.remaining; }, 0)) + ' overdue') +
        '</div>' +
        '<div class="card"><div class="toolbar">' +
        searchBox('fee-q', 'Search student or fee…') +
        '<select id="fee-status" style="max-width:170px"><option value="">All statuses</option>' +
        ['Paid', 'Partial', 'Unpaid', 'Overdue'].map(function (s) { return '<option value="' + s + '"' + (feeFilter.status === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>' +
        '<select id="fee-class" style="max-width:170px"><option value="">All classes</option>' +
        c.classes.map(function (cl) { return '<option value="' + cl.id + '"' + (String(feeFilter.classId) === String(cl.id) ? ' selected' : '') + '>Class ' + esc(cl.name) + '</option>'; }).join('') + '</select>' +
        '<span class="spacer"></span>' +
        (canManage ? '<button class="btn" id="add-fee">+ New fee</button>' : '') +
        '</div>' +
        (shown.length ? '<div class="table-wrap"><table><thead><tr><th>Student</th><th>Fee</th><th>Amount</th><th>Paid</th><th>Remaining</th><th>Due date</th><th>Status</th><th></th></tr></thead><tbody>' +
          shown.map(function (f) {
            return '<tr><td><b>' + esc(f.studentName) + '</b><br><span class="muted small">Class ' + esc(f.className) + '</span></td>' +
              '<td>' + esc(f.title) + (f.isActive === false ? ' ' + badge('Inactive', 'gray') : '') + (f.notes ? '<br><span class="muted small">' + esc(f.notes) + '</span>' : '') + '</td>' +
              '<td>' + money(f.amount) + '</td><td>' + money(f.paidAmount) + '</td><td><b>' + money(f.remaining) + '</b></td>' +
              '<td>' + esc(f.dueDate) + '</td><td>' + feeStatusBadge(f.status) + '</td>' +
              '<td style="white-space:nowrap"><button class="btn small secondary" data-payments="' + f.id + '">Payments</button> ' +
              (canManage && f.remaining > 0 && f.isActive !== false ? '<button class="btn small" data-pay="' + f.id + '">Record payment</button> ' : '') +
              (canManage ? '<button class="btn small secondary" data-edit-fee="' + f.id + '">Edit</button> <button class="btn small danger" data-del-fee="' + f.id + '">Delete</button>' : '') +
              '</td></tr>';
          }).join('') + '</tbody></table></div>'
          : '<p class="muted">No fees match. ' + (canManage ? 'Create the first fee with “New fee”.' : 'Fees for your family will appear here.') + '</p>') +
        '<p class="muted small" style="margin-top:10px">Status is calculated from payments: Paid, Partial, Unpaid, or Overdue when the due date passed with a balance left. A payment can never exceed the remaining balance — the server checks this too.</p></div>';
      var qInput = $('#fee-q');
      qInput.value = feeFilter.q;
      qInput.addEventListener('input', function () { feeFilter.q = qInput.value; renderFees(); var el = $('#fee-q'); el.focus(); el.setSelectionRange(el.value.length, el.value.length); });
      $('#fee-status').onchange = function (e) { feeFilter.status = e.target.value; renderFees(); };
      $('#fee-class').onchange = function (e) { feeFilter.classId = e.target.value; renderFees(); };
      function feeForm(fee) {
        openModal(fee ? 'Edit fee' : 'New fee',
          selectField('Student', 'studentId', c.students.filter(function (s) { return s.isActive; }).map(function (s) { return { value: s.id, label: s.fullName }; }), fee ? fee.studentId : null, true) +
          selectField('Academic year', 'academicYearId', c.years.map(function (y) { return { value: y.id, label: y.name + ' (' + y.status + ')' }; }), fee ? fee.academicYearId : (c.activeYear ? c.activeYear.id : null), true) +
          field('Title', 'title', fee ? fee.title : 'Tuition 2025-2026', 'text', true) +
          field('Amount (EGP)', 'amount', fee ? fee.amount : '', 'number', true, 'min="1" step="any"') +
          field('Due date', 'dueDate', fee ? fee.dueDate : todayISO(), 'date', true) +
          field('Notes', 'notes', fee ? fee.notes : '') +
          (fee ? checkboxField('Active', 'isActive', fee.isActive !== false) : ''),
          async function (data) {
            var body = { studentId: Number(data.studentId), academicYearId: Number(data.academicYearId), title: data.title, amount: Number(data.amount), dueDate: data.dueDate, notes: data.notes };
            if (!(body.amount > 0)) { toast('Fee amount must be greater than zero.', 'error'); return; }
            try {
              if (fee) { body.isActive = boolVal(data, 'isActive', true); await api.updateFees(fee.id, body); toast('Fee updated.', 'success'); }
              else { await api.createFees(body); toast('Fee created.', 'success'); }
              closeModal(); renderFees();
            } catch (e) { toast(e.message, 'error'); }
          });
      }
      if (canManage) {
        $('#add-fee').onclick = function () { feeForm(null); };
        contentEl.querySelectorAll('[data-edit-fee]').forEach(function (b) {
          b.onclick = function () { feeForm(byId(fees, b.dataset.editFee)); };
        });
        contentEl.querySelectorAll('[data-del-fee]').forEach(function (b) {
          b.onclick = async function () {
            if (!confirmDlg('Delete this fee? Fees with payments cannot be deleted — deactivate them instead.')) return;
            try { await api.deleteFees(b.dataset.delFee); toast('Fee deleted.', 'success'); renderFees(); }
            catch (e) { toast(e.message, 'error'); }
          };
        });
        contentEl.querySelectorAll('[data-pay]').forEach(function (b) {
          b.onclick = function () {
            var fee = byId(fees, b.dataset.pay);
            openModal('Record payment — ' + fee.studentName,
              '<p class="muted" style="margin-bottom:12px">' + esc(fee.title) + ' · Remaining balance: <b>' + money(fee.remaining) + '</b>. The payment cannot be more than the remaining balance.</p>' +
              field('Amount (EGP)', 'amount', fee.remaining, 'number', true, 'min="1" max="' + fee.remaining + '" step="any"') +
              field('Payment date', 'paymentDate', todayISO(), 'date', true) +
              selectField('Method', 'method', ['Cash', 'Card', 'Transfer'].map(function (m) { return { value: m, label: m }; }), 'Cash', true) +
              field('Reference (receipt no.)', 'reference', '') +
              field('Notes', 'notes', ''),
              async function (data) {
                var amount = Number(data.amount);
                if (!(amount > 0)) { toast('Payment amount must be greater than zero.', 'error'); return; }
                if (amount > fee.remaining) { toast('Payment exceeds the remaining balance of ' + fee.remaining + ' EGP.', 'error'); return; }
                try {
                  var saved = await api.createPayments({ feeId: fee.id, amount: amount, paymentDate: data.paymentDate, method: data.method, reference: data.reference, notes: data.notes });
                  closeModal();
                  toast('Payment recorded. Remaining: ' + saved.feeRemaining + ' EGP (' + saved.feeStatus + ').', 'success');
                  renderFees();
                } catch (e) { toast(e.message, 'error'); }
              }, 'Record payment');
          };
        });
      }
      contentEl.querySelectorAll('[data-payments]').forEach(function (b) {
        b.onclick = async function () {
          var fee = byId(fees, b.dataset.payments);
          try {
            var pays = await api.listPayments({ feeId: fee.id });
            openModal('Payments — ' + fee.studentName + ' (' + fee.title + ')',
              (pays.length ? '<div class="table-wrap"><table><thead><tr><th>Date</th><th>Amount</th><th>Method</th><th>Reference</th></tr></thead><tbody>' +
                pays.map(function (p) { return '<tr><td>' + esc(p.paymentDate) + '</td><td><b>' + money(p.amount) + '</b></td><td>' + esc(p.method) + '</td><td>' + esc(p.reference || '—') + '</td></tr>'; }).join('') +
                '</tbody></table></div>' : '<p class="muted">No payments recorded for this fee yet.</p>') +
              '<p style="margin-top:12px">Paid <b>' + money(fee.paidAmount) + '</b> of ' + money(fee.amount) + ' · Remaining <b>' + money(fee.remaining) + '</b> ' + feeStatusBadge(fee.status) + '</p>',
              function () { closeModal(); }, 'Close');
          } catch (e) { toast(e.message, 'error'); }
        };
      });
    } catch (e) { showError(e.message); }
  }

  // ---------------------------------------------------------------- page: notifications
  async function renderNotifications() {
    contentEl.innerHTML = loadingHtml();
    try {
      var list = await api.listNotifications();
      var unread = list.filter(function (n) { return !n.isRead; }).length;
      state.unreadNotifs = unread;
      contentEl.innerHTML =
        '<div class="card"><div class="toolbar"><h2 style="margin:0">Notifications</h2>' +
        (unread ? badge(unread + ' unread', 'amber') : badge('All read', 'green')) +
        '<span class="spacer"></span>' +
        (unread ? '<button class="btn secondary" id="read-all">Mark all as read</button>' : '') +
        '</div>' +
        '<p class="muted small" style="margin-bottom:12px">Absence alerts are sent here automatically when a student is marked Absent, to every linked parent who opted in.</p>' +
        notificationsHtml(list, true) + '</div>';
      var readAll = $('#read-all');
      if (readAll) readAll.onclick = async function () {
        try { await api.markAllNotificationsRead(); toast('All notifications marked as read.', 'success'); refreshNotifBadge(); renderNotifications(); }
        catch (e) { toast(e.message, 'error'); }
      };
      contentEl.querySelectorAll('[data-read-notif]').forEach(function (b) {
        b.onclick = async function () {
          try { await api.markNotificationRead(b.dataset.readNotif); refreshNotifBadge(); renderNotifications(); }
          catch (e) { toast(e.message, 'error'); }
        };
      });
      refreshNotifBadge();
    } catch (e) { showError(e.message); }
  }

  // ---------------------------------------------------------------- page: results
  var resultsStudentId = null;
  async function renderResults() {
    contentEl.innerHTML = loadingHtml();
    try {
      await loadAll();
      var c = state.cache;
      var role = state.user.role;
      var options = [];
      if (role === 'Student') options = c.students.filter(function (s) { return s.id === state.user.linkedId; });
      else if (role === 'Parent') options = c.students; // cache already scoped to linked children
      else options = c.students;
      if (!resultsStudentId || !byId(options, resultsStudentId)) resultsStudentId = options.length ? options[0].id : null;
      var result = null;
      if (resultsStudentId) {
        try { result = await api.reportResults(resultsStudentId); } catch (e) { result = null; }
      }
      contentEl.innerHTML =
        '<div class="card"><div class="toolbar">' +
        '<label style="margin:0">Student</label>' +
        '<select id="res-student" style="max-width:280px"' + (role === 'Student' ? ' disabled' : '') + '>' +
        options.map(function (s) { return '<option value="' + s.id + '"' + (s.id === resultsStudentId ? ' selected' : '') + '>' + esc(s.fullName) + '</option>'; }).join('') +
        '</select><span class="spacer"></span></div>' +
        (result ? '<h2>' + esc(result.studentName) + (result.className ? ' <span class="muted small">Class ' + esc(result.className) + '</span>' : '') + '</h2>' + resultsHtml(result)
          : '<p class="muted">No results available for this student yet.</p>') +
        '<p class="muted small" style="margin-top:10px">Percentages are calculated by the server from assessment scores (score ÷ max score). Overall is total score ÷ total max score.</p></div>';
      var sel = $('#res-student');
      if (sel) sel.onchange = function (e) { resultsStudentId = Number(e.target.value); renderResults(); };
    } catch (e) { showError(e.message); }
  }

  // ---------------------------------------------------------------- page: reports
  async function renderReports() {
    contentEl.innerHTML = loadingHtml();
    try {
      var role = state.user.role;
      var html = '';
      // Students report (Admin / Teacher / Accountant)
      var stu = null;
      try { stu = await api.reportStudents(); } catch (e) { stu = null; }
      if (stu) {
        html += '<div class="stat-grid">' +
          statCard('Active Students', stu.totalActive, stu.totalStudents + ' registered') +
          statCard('Enrolled', stu.totalEnrolled, 'Placed in a class') +
          statCard('Classes', stu.perClass.length, 'With enrolments counted') +
          '</div>' +
          '<div class="grid-2"><div class="card"><h2>Students per class</h2><div class="table-wrap"><table><thead><tr><th>Class</th><th>Students</th></tr></thead><tbody>' +
          stu.perClass.map(function (r) { return '<tr><td><b>Class ' + esc(r.className) + '</b></td><td>' + r.students + '</td></tr>'; }).join('') +
          '</tbody></table></div></div>' +
          '<div class="card"><h2>Students per stage</h2><div class="table-wrap"><table><thead><tr><th>Stage</th><th>Students</th></tr></thead><tbody>' +
          stu.perStage.map(function (r) { return '<tr><td><b>' + esc(r.stageName) + '</b></td><td>' + r.students + '</td></tr>'; }).join('') +
          '</tbody></table></div></div></div>';
      }
      // Fees & payments report (Admin / Accountant)
      if (role === 'Admin' || role === 'Accountant') {
        var fr = await api.reportFees();
        html += '<div class="stat-grid">' +
          statCard('Total Due', money(fr.totalDue), fr.feesCount + ' active fees') +
          statCard('Collected', money(fr.totalCollected), fr.paidCount + ' fully paid') +
          statCard('Outstanding', money(fr.outstanding), fr.partialCount + ' partial · ' + fr.unpaidCount + ' unpaid') +
          statCard('Overdue', fr.overdueCount, moneyText(fr.overdueAmount) + ' overdue') +
          '</div>' +
          '<div class="card"><h2>Fees per class</h2><div class="table-wrap"><table><thead><tr><th>Class</th><th>Fees</th><th>Total due</th><th>Collected</th><th>Outstanding</th><th>Overdue</th></tr></thead><tbody>' +
          fr.perClass.map(function (r) {
            return '<tr><td><b>Class ' + esc(r.className) + '</b></td><td>' + r.feesCount + '</td><td>' + money(r.totalDue) + '</td><td>' + money(r.totalCollected) + '</td><td><b>' + money(r.outstanding) + '</b></td><td>' + r.overdueCount + '</td></tr>';
          }).join('') + '</tbody></table></div></div>' +
          '<div class="card"><h2>Overdue fees (' + fr.overdue.length + ')</h2>' +
          (fr.overdue.length ? '<div class="table-wrap"><table><thead><tr><th>Student</th><th>Class</th><th>Fee</th><th>Remaining</th><th>Due date</th><th>Status</th></tr></thead><tbody>' +
            fr.overdue.map(function (f) {
              return '<tr><td><b>' + esc(f.studentName) + '</b></td><td>' + esc(f.className) + '</td><td>' + esc(f.title) + '</td><td><b>' + money(f.remaining) + '</b></td><td>' + esc(f.dueDate) + '</td><td>' + feeStatusBadge(f.status) + '</td></tr>';
            }).join('') + '</tbody></table></div>'
            : '<p class="muted">No overdue fees. Every balance is inside its due date.</p>') + '</div>';
      }
      // Attendance + grades reports (Admin / Teacher)
      if (role === 'Admin' || role === 'Teacher') {
        var att = await api.reportAttendance();
        var grd = await api.reportGrades();
        html += '<div class="card"><h2>Attendance rate per class</h2><div class="table-wrap"><table><thead><tr><th>Class</th><th>Records</th><th>Present</th><th>Absent</th><th>Late</th><th>Excused</th><th>Rate</th></tr></thead><tbody>' +
          att.map(function (r) {
            return '<tr><td><b>' + esc(r.className) + '</b></td><td>' + r.totalRecords + '</td><td>' + r.present + '</td><td>' + r.absent + '</td><td>' + r.late + '</td><td>' + r.excused + '</td><td><b>' + (r.attendanceRate === null ? '—' : r.attendanceRate + '%') + '</b></td></tr>';
          }).join('') + '</tbody></table></div></div>' +
          '<div class="card"><h2>Average grade per subject</h2><div class="table-wrap"><table><thead><tr><th>Subject</th><th>Grades</th><th>Average score</th><th>Max score</th></tr></thead><tbody>' +
          grd.map(function (r) {
            return '<tr><td><b>' + esc(r.subjectName) + '</b></td><td>' + r.gradesCount + '</td><td><b>' + (r.averageScore === null ? '—' : r.averageScore) + '</b></td><td>' + (r.maxScore === null ? '—' : r.maxScore) + '</td></tr>';
          }).join('') + '</tbody></table></div></div>';
      }
      html += '<p class="muted small">All numbers come from the reports API — nothing here is hardcoded.</p>';
      contentEl.innerHTML = html;
    } catch (e) { showError(e.message); }
  }

  // ---------------------------------------------------------------- page: access denied
  function renderAccessDenied() {
    var denied = state.deniedPage || null;
    var need = denied ? requiredRolesText(denied) : null;
    contentEl.innerHTML =
      '<div class="card" style="text-align:center;padding:48px 24px">' +
      '<div style="font-size:44px;color:var(--red);font-weight:700">✕</div>' +
      '<h2>Access Denied</h2>' +
      '<p class="muted">You do not have permission to view this page' +
      (denied ? ' (<b>' + esc(denied) + '</b>)' : '') + ' or do this action.' +
      (need ? ' It requires: <b>' + esc(need) + '</b>.' : '') +
      ' Your role is <b>' + esc(state.user ? state.user.role : '—') + '</b>. If you think this is a mistake, ask the Admin.</p>' +
      '<div style="margin-top:18px"><button class="btn" onclick="window.__go(\'dashboard\')">Back to dashboard</button></div></div>';
  }

  // ---------------------------------------------------------------- page: user accounts
  function showTempPassword(title, temp) {
    openModal(title,
      '<p>Copy it now — it is shown only once. Give it to the user; they can change it after logging in from My Profile.</p>' +
      '<div class="temp-pass"><code>' + esc(temp) + '</code></div>',
      function () { closeModal(); }, 'Done');
  }
  async function renderUsers() {
    contentEl.innerHTML = loadingHtml();
    try {
      var users = await api.listUsers();
      var canCreate = creatableRoles().length > 0;
      var canToggle = canAffairs('CanActivateDeactivate');
      var canReset = canAffairs('CanResetPassword');
      contentEl.innerHTML =
        '<div class="toolbar">' + searchBox('q', 'Search users…') + '<span class="spacer"></span>' +
        (canCreate ? '<button class="btn" id="add-user">+ Create user account</button>' : '') + '</div>' +
        '<div class="card"><div class="table-wrap"><table id="tbl"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr></thead><tbody>' +
        users.map(function (u) {
          return '<tr><td><b>' + esc(u.name || u.fullName) + '</b></td><td>' + esc(u.email) + '</td><td>' + esc(u.role) + '</td><td>' + statusBadge(u.isActive) + '</td>' +
            '<td style="white-space:nowrap">' +
            (canToggle && u.id !== state.user.id ? '<button class="btn small secondary" data-toggle="' + u.id + '" data-active="' + (u.isActive ? '1' : '0') + '">' + (u.isActive ? 'Deactivate' : 'Activate') + '</button> ' : '') +
            (canReset ? '<button class="btn small secondary" data-reset="' + u.id + '">Reset password</button>' : '') +
            '</td></tr>';
        }).join('') + '</tbody></table></div></div>' +
        '<p class="muted small">Only the Admin can create Admin and Affairs accounts. Affairs can only create Student, Teacher and Parent accounts — and only the ones the Admin allowed. Deactivated accounts cannot log in. A reset password is shown once — copy it and give it to the user.</p>';
      filterRows('q', 'tbl');
      if (canCreate) $('#add-user').onclick = function () { go('users/new'); };
      contentEl.querySelectorAll('[data-toggle]').forEach(function (b) {
        b.onclick = async function () {
          var u = users.find(function (x) { return x.id === Number(b.dataset.toggle); });
          var toActive = b.dataset.active !== '1';
          if (!confirmDlg((toActive ? 'Activate' : 'Deactivate') + ' the account of ' + (u.name || u.fullName) + ' (' + u.email + ')?')) return;
          try {
            if (toActive) await api.activateUser(u.id); else await api.deactivateUser(u.id);
            toast('Account ' + (toActive ? 'activated.' : 'deactivated.'), 'success'); renderUsers();
          } catch (e) { toast(e.message, 'error'); }
        };
      });
      contentEl.querySelectorAll('[data-reset]').forEach(function (b) {
        b.onclick = async function () {
          var u = users.find(function (x) { return x.id === Number(b.dataset.reset); });
          if (!confirmDlg('Reset the password of ' + (u.name || u.fullName) + ' (' + u.email + ')? A new temporary password will be generated.')) return;
          try {
            var res = await api.resetUserPassword(u.id);
            if (res && res.tempPassword) showTempPassword('Temporary password for ' + (u.name || u.fullName), res.tempPassword);
            else toast('Password reset.', 'success');
          } catch (e) { toast(e.message, 'error'); }
        };
      });
    } catch (e) { showError(e.message); }
  }

  // ---------------------------------------------------------------- page: create user account
  function roleFieldsHtml(role, c) {
    if (role === 'Student') {
      return field('Date of birth', 'dob', '', 'date', true) +
        selectField('Gender', 'gender', [{ value: 'Male', label: 'Male' }, { value: 'Female', label: 'Female' }], 'Male', true) +
        selectField('Class (optional — enrolls the student)', 'classId', [{ value: '', label: 'No class yet' }].concat(c.classes.map(function (cl) { return { value: cl.id, label: cl.name + ' · ' + nameOf(c.grades, cl.gradeLevelId) }; })), '', false);
    }
    if (role === 'Teacher') {
      return '<div class="field"><label>Subjects</label><select name="subjects" multiple size="5">' +
        c.subjects.map(function (s) { return '<option value="' + s.id + '">' + esc(s.name) + '</option>'; }).join('') +
        '</select><p class="muted small">Hold Ctrl (or Cmd on Mac) to pick more than one.</p></div>';
    }
    if (role === 'Parent') {
      return '<div class="field"><label>Link children</label><select name="childIds" multiple size="5">' +
        c.students.map(function (s) { return '<option value="' + s.id + '">' + esc(s.fullName) + '</option>'; }).join('') +
        '</select><p class="muted small">Hold Ctrl (or Cmd on Mac) to pick more than one. The parent will only see the children linked here.</p></div>';
    }
    return '';
  }
  async function renderUserNew() {
    contentEl.innerHTML = loadingHtml();
    try {
      await loadAll();
      var c = state.cache;
      var roles = creatableRoles();
      if (!roles.length) { renderAccessDenied(); return; }
      var preset = state.pendingUserRole && roles.includes(state.pendingUserRole) ? state.pendingUserRole : roles[0];
      state.pendingUserRole = null;
      contentEl.innerHTML =
        '<div class="card"><h2>Create user account</h2>' +
        '<p class="muted">Accounts are created by an operator (Admin or Affairs) — there is no public sign-up. ' +
        'If you leave the password empty, a temporary password is generated and shown to you once.</p>' +
        '<form id="new-user-form">' +
        field('Full name', 'name', '', 'text', true) +
        field('Email', 'email', '', 'email', true) +
        '<div class="field"><label><input type="checkbox" id="auto-pass" checked style="width:auto"> Auto-generate a temporary password</label></div>' +
        '<div class="field hidden" id="pass-field"><label>Password</label><input name="password" type="text" autocomplete="new-password" minlength="6" placeholder="At least 6 characters"></div>' +
        selectField('Role', 'role', roles.map(function (r) { return { value: r, label: r }; }), preset, true) +
        '<div id="role-fields"></div>' +
        '<div style="display:flex;gap:10px;margin-top:16px"><button type="submit" class="btn">Create account</button>' +
        '<button type="button" class="btn secondary" id="cancel-new">Cancel</button></div>' +
        '</form></div>' +
        '<div id="new-user-result"></div>';
      var form = $('#new-user-form');
      var roleSel = form.querySelector('[name=role]');
      var refreshRoleFields = function () { $('#role-fields').innerHTML = roleFieldsHtml(roleSel.value, c); };
      roleSel.addEventListener('change', refreshRoleFields);
      refreshRoleFields();
      $('#auto-pass').addEventListener('change', function (e) {
        $('#pass-field').classList.toggle('hidden', e.target.checked);
        form.querySelector('[name=password]').required = !e.target.checked;
      });
      $('#cancel-new').onclick = function () { go('users'); };
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        var fd = new FormData(form);
        var body = { name: String(fd.get('name') || '').trim(), email: String(fd.get('email') || '').trim(), role: fd.get('role') };
        if (!$('#auto-pass').checked) body.password = fd.get('password');
        if (body.role === 'Student') {
          body.dob = fd.get('dob'); body.gender = fd.get('gender');
          if (fd.get('classId')) body.classId = Number(fd.get('classId'));
        }
        if (body.role === 'Teacher') body.subjects = fd.getAll('subjects').map(Number);
        if (body.role === 'Parent') body.childIds = fd.getAll('childIds').map(Number);
        try {
          var created = await api.registerUser(body);
          var html = '<div class="card"><h2>Account created</h2><p><b>' + esc(created.name || body.name) + '</b> (' + esc(created.role || body.role) + ') — ' + esc(created.email || body.email) + '</p>';
          if (created.tempPassword) {
            html += '<div class="temp-pass"><b>Temporary password (shown once — copy it now):</b><br><code>' + esc(created.tempPassword) + '</code></div>' +
              '<p class="muted small">Give this password to the user. They can change it after logging in, from My Profile.</p>';
          }
          html += '<div style="margin-top:14px;display:flex;gap:10px"><button class="btn" id="done-new">Done</button>' +
            '<button class="btn secondary" id="another-new">Create another</button></div></div>';
          $('#new-user-result').innerHTML = html;
          form.reset();
          $('#pass-field').classList.add('hidden');
          refreshRoleFields();
          window.scrollTo(0, 0);
          $('#done-new').onclick = function () { go('users'); };
          $('#another-new').onclick = function () { renderUserNew(); };
        } catch (err) { toast(err.message, 'error'); }
      });
    } catch (e) { showError(e.message); }
  }

  // ---------------------------------------------------------------- page: my profile & settings
  async function renderProfile() {
    contentEl.innerHTML = loadingHtml();
    try {
      await loadAll();
      var u = state.user;
      var linked = null, detailPage = null;
      if (u.role === 'Student') { linked = byId(state.cache.students, u.linkedId); detailPage = 'students/' + u.linkedId; }
      if (u.role === 'Teacher') { linked = byId(state.cache.teachers, u.linkedId); detailPage = 'teachers/' + u.linkedId; }
      if (u.role === 'Parent') { linked = byId(state.cache.parents, u.linkedId); }
      contentEl.innerHTML =
        '<div class="grid-2"><div class="card"><h2>My profile</h2>' +
        '<p><b>' + esc(u.fullName) + '</b></p>' +
        '<p class="muted">' + esc(u.email) + ' · ' + esc(u.role) + '</p>' +
        (linked ? '<hr style="margin:12px 0;border:none;border-top:1px solid var(--border)">' +
          (linked.dateOfBirth ? '<p>Date of birth: <b>' + esc(linked.dateOfBirth) + '</b> · Gender: <b>' + esc(linked.gender) + '</b></p>' : '') +
          (linked.phoneNumber ? '<p>Phone: <b>' + esc(linked.phoneNumber) + '</b></p>' : '') +
          (linked.address ? '<p class="muted">' + esc(linked.address) + '</p>' : '') +
          (linked.hireDate ? '<p>Hired: <b>' + esc(linked.hireDate) + '</b></p>' : '') : '') +
        (detailPage ? '<p style="margin-top:14px"><button class="btn secondary" onclick="window.__go(\'' + detailPage + '\')">View full details</button></p>' : '') +
        '</div><div class="card"><h2>Change password</h2>' +
        '<form id="pw-form">' +
        field('Current password', 'currentPassword', '', 'password', true) +
        field('New password', 'newPassword', '', 'password', true) +
        field('Confirm new password', 'confirmPassword', '', 'password', true) +
        '<button type="submit" class="btn">Change password</button></form>' +
        '<p class="muted small" id="pw-msg" style="margin-top:10px"></p></div></div>';
      $('#pw-form').addEventListener('submit', async function (e) {
        e.preventDefault();
        var fd = new FormData(e.target);
        var msg = $('#pw-msg');
        if (fd.get('newPassword') !== fd.get('confirmPassword')) { msg.textContent = 'The new passwords do not match.'; return; }
        try {
          await api.changePassword({ currentPassword: fd.get('currentPassword'), newPassword: fd.get('newPassword') });
          msg.textContent = 'Password changed.';
          e.target.reset();
          toast('Password changed.', 'success');
        } catch (err) { msg.textContent = err.message; }
      });
    } catch (e) { showError(e.message); }
  }

  // ---------------------------------------------------------------- page: student profile details
  async function renderStudentProfile(id) {
    contentEl.innerHTML = loadingHtml();
    try {
      await loadAll();
      var c = state.cache;
      var sid = Number(id);
      // Ownership guard (the server/demo store enforces this too — a 403
      // there shows Access Denied as well).
      if (state.user.role === 'Student' && sid !== Number(state.user.linkedId)) { renderAccessDenied(); return; }
      if (state.user.role === 'Parent') {
        var mine = (c.studentParents || []).some(function (l) { return l.parentId === state.user.linkedId && l.studentId === sid; });
        if (!mine) { renderAccessDenied(); return; }
      }
      if (state.user.role === 'Teacher') {
        var myCls = (c.assignments || []).filter(function (a) { return a.teacherId === state.user.linkedId && a.isActive; }).map(function (a) { return a.classId; });
        var enrT = (c.enrollments || []).find(function (e) { return e.studentId === sid && e.status === 'Active'; });
        if (!enrT || !myCls.includes(enrT.classId)) { renderAccessDenied(); return; }
      }
      var s = byId(c.students, sid);
      if (!s) { contentEl.innerHTML = '<div class="error-box">Student not found.</div>'; return; }
      $('#page-title').textContent = s.fullName;
      var enr = (c.enrollments || []).find(function (e) { return e.studentId === sid && e.status === 'Active'; });
      var cls = enr ? byId(c.classes, enr.classId) : null;
      var att = [], grades = [], assessments = [], tt = [];
      try { var allAtt = await api.listAttendance(null, { quiet403: true }); att = allAtt.filter(function (a) { return enr && a.studentEnrollmentId === enr.id; }).slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); }); } catch (e) { att = []; }
      try { assessments = await api.listAssessments(null, { quiet403: true }); grades = await api.listGrades(null, { quiet403: true }); } catch (e) { assessments = []; grades = []; }
      try { var allTt = await api.listTimetable(null, { quiet403: true }); tt = cls ? allTt.filter(function (x) { return x.classId === cls.id; }) : []; } catch (e) { tt = []; }
      var myGrades = enr ? grades.filter(function (g) { return g.studentEnrollmentId === enr.id; }) : [];
      var parents = (c.studentParents || []).filter(function (l) { return l.studentId === sid; });
      var canEditStudent = state.user.role === 'Admin' || canAffairs('CanEditStudents');
      contentEl.innerHTML =
        '<div class="grid-2"><div class="card"><h2>Personal information</h2>' +
        '<p><b>' + esc(s.fullName) + '</b> ' + statusBadge(s.isActive) + '</p>' +
        '<p class="muted">Student ID: ' + s.id + ' · Born ' + esc(s.dateOfBirth) + ' · ' + esc(s.gender) + '</p>' +
        (s.address ? '<p class="muted">' + esc(s.address) + '</p>' : '') +
        (s.phoneNumber ? '<p class="muted">Phone: ' + esc(s.phoneNumber) + '</p>' : '') +
        (parents.length ? '<h3 style="margin-top:14px">Parents</h3>' + parents.map(function (l) { return '<p>' + esc(nameOf(c.parents, l.parentId)) + ' <span class="muted small">(' + esc(l.relationshipType) + (l.isPrimaryContact ? ', primary' : '') + ')</span></p>'; }).join('') : '') +
        (canEditStudent ? '<p style="margin-top:14px"><button class="btn secondary" id="edit-student">Edit student</button></p>' : '') +
        '</div><div class="card"><h2>Academic information</h2>' +
        (cls ? '<p>Class: <b>' + esc(cls.name) + '</b> · ' + esc(nameOf(c.grades, cls.gradeLevelId)) + ' · ' + esc(nameOf(c.years, cls.academicYearId)) + '</p>' +
          '<p class="muted">Enrolled on ' + esc(enr.enrollmentDate) + ' · Status: ' + esc(enr.status) + '</p>'
          : '<p class="muted">Not enrolled in a class yet.</p>') +
        '<p style="margin-top:10px">Attendance rate: <b>' + (att.length ? Math.round(att.filter(function (a) { return a.status === 'Present' || a.status === 'Late'; }).length / att.length * 100) + '%' : '—') + '</b> (' + att.length + ' records)</p>' +
        '</div></div>' +
        '<div class="grid-2"><div class="card"><h2>Attendance records</h2>' +
        (att.length ? '<div class="table-wrap"><table><thead><tr><th>Date</th><th>Status</th></tr></thead><tbody>' +
          att.map(function (a) { return '<tr><td>' + esc(a.date) + '</td><td>' + attBadge(a.status) + '</td></tr>'; }).join('') + '</tbody></table></div>'
          : '<p class="muted">No attendance records yet.</p>') +
        '</div><div class="card"><h2>Grades</h2>' +
        (myGrades.length ? '<div class="table-wrap"><table><thead><tr><th>Assessment</th><th>Score</th></tr></thead><tbody>' +
          myGrades.map(function (g) { var a = byId(assessments, g.assessmentId); return '<tr><td>' + esc(a ? a.name : '—') + '</td><td><b>' + esc(g.score) + '</b> / ' + esc(a ? a.maxScore : '—') + '</td></tr>'; }).join('') + '</tbody></table></div>'
          : '<p class="muted">No grades yet.</p>') +
        '</div></div>' +
        '<div class="card"><h2>Timetable</h2>' + timetableHtml(tt) + '</div>' +
        '<p><button class="btn secondary" onclick="window.__go(\'students\')">Back to students</button></p>';
      if (canEditStudent) {
        $('#edit-student').onclick = function () { studentForm(s, function () { renderStudentProfile(sid); }); };
      }
    } catch (e) { showError(e.message); }
  }

  // ---------------------------------------------------------------- page: teacher profile details
  async function renderTeacherProfile(id) {
    contentEl.innerHTML = loadingHtml();
    try {
      await loadAll();
      var c = state.cache;
      var tid = Number(id);
      if (state.user.role === 'Teacher' && tid !== Number(state.user.linkedId)) { renderAccessDenied(); return; }
      var t = byId(c.teachers, tid);
      if (!t) { contentEl.innerHTML = '<div class="error-box">Teacher not found.</div>'; return; }
      $('#page-title').textContent = t.fullName;
      var myAsg = (c.assignments || []).filter(function (a) { return a.teacherId === tid && a.isActive; });
      var myClassIds = myAsg.map(function (a) { return a.classId; }).filter(function (v, i, arr) { return arr.indexOf(v) === i; });
      var myStudents = (c.enrollments || []).filter(function (e) { return myClassIds.includes(e.classId) && e.status === 'Active'; })
        .map(function (e) { return byId(c.students, e.studentId); }).filter(Boolean)
        .filter(function (s, i, arr) { return arr.indexOf(s) === i; });
      var tt = [];
      try { var allTt = await api.listTimetable(null, { quiet403: true }); tt = allTt.filter(function (x) { return x.teacherId === tid; }); } catch (e) { tt = []; }
      contentEl.innerHTML =
        '<div class="grid-2"><div class="card"><h2>Profile</h2>' +
        '<p><b>' + esc(t.fullName) + '</b> ' + statusBadge(t.isActive) + '</p>' +
        '<p class="muted">Phone: ' + esc(t.phoneNumber || '—') + ' · Hired ' + esc(t.hireDate || '—') + '</p>' +
        (t.address ? '<p class="muted">' + esc(t.address) + '</p>' : '') +
        (t.subjects && t.subjects.length ? '<p style="margin-top:8px">Subjects: ' + t.subjects.map(function (sid) { return esc(nameOf(c.subjects, sid)); }).join(', ') + '</p>' : '') +
        (state.user.role === 'Admin' ? '<p style="margin-top:14px"><button class="btn secondary" id="edit-teacher">Edit teacher</button></p>' : '') +
        '</div><div class="card"><h2>Assigned classes</h2>' +
        (myAsg.length ? myAsg.map(function (a) {
          return '<div class="list-row"><span>Class <b>' + esc(nameOf(c.classes, a.classId)) + '</b> · ' + esc(gradeSubjectLabel(byId(c.gradeSubjects, a.gradeSubjectId))) + '</span><span class="muted small">since ' + esc(a.assignedDate) + '</span></div>';
        }).join('') : '<p class="muted">No active assignments.</p>') +
        '</div></div>' +
        '<div class="grid-2"><div class="card"><h2>Students (' + myStudents.length + ')</h2>' +
        (myStudents.length ? myStudents.map(function (s) {
          var enr = (c.enrollments || []).find(function (e) { return e.studentId === s.id && myClassIds.includes(e.classId) && e.status === 'Active'; });
          return '<div class="list-row"><span><b>' + esc(s.fullName) + '</b> <span class="muted small">Class ' + esc(enr ? nameOf(c.classes, enr.classId) : '—') + '</span></span><button class="btn small secondary" onclick="window.__go(\'students/' + s.id + '\')">View</button></div>';
        }).join('') : '<p class="muted">No students in the assigned classes yet.</p>') +
        '</div><div class="card"><h2>Schedule</h2>' + timetableHtml(tt) + '</div></div>' +
        '<p><button class="btn secondary" onclick="window.__go(\'teachers\')">Back to teachers</button></p>';
      if (state.user.role === 'Admin') {
        $('#edit-teacher').onclick = function () { teacherForm(t, function () { renderTeacherProfile(tid); }); };
      }
    } catch (e) { showError(e.message); }
  }

  // ---------------------------------------------------------------- page: settings (Admin only)
  async function renderSettings() {
    contentEl.innerHTML = loadingHtml();
    try {
      var users = await api.listUsers();
      var affairsUsers = users.filter(function (u) { return u.role === 'Affairs'; });
      var info = {};
      try { info = JSON.parse(localStorage.getItem('sms_school_info') || '{}'); } catch (e) { info = {}; }
      contentEl.innerHTML =
        '<div class="card"><h2>School information</h2>' +
        '<form id="school-form">' +
        field('School name', 'schoolName', info.schoolName || 'School Management System', 'text', true) +
        field('Address', 'address', info.address || '') +
        field('Phone', 'phone', info.phone || '', 'tel') +
        field('Email', 'email', info.email || '', 'email') +
        '<button type="submit" class="btn">Save school info</button></form>' +
        '<p class="muted small" style="margin-top:10px">Saved in this browser (demo). The live backend stores school info centrally.</p></div>' +
        '<div class="card"><h2>Student Affairs accounts &amp; permissions</h2>' +
        '<p class="muted">Tick what each Affairs account is allowed to do. Unticked means the action is blocked — in the menus and on the server. Admin accounts always have every permission.</p>' +
        (affairsUsers.length ? affairsUsers.map(function (u) {
          return '<div class="perm-user" data-uid="' + u.id + '"><h3>' + esc(u.name || u.fullName) + ' <span class="muted small">' + esc(u.email) + '</span></h3>' +
            '<div class="perm-grid" data-flags><p class="muted small">Loading permissions…</p></div>' +
            '<button class="btn small" data-save="' + u.id + '">Save permissions</button></div>';
        }).join('') : '<p class="muted">No Affairs accounts yet. Create one from User Accounts.</p>') +
        '<p style="margin-top:12px"><button class="btn secondary" id="new-affairs">+ Create Affairs account</button></p></div>' +
        '<div class="card"><h2>Backup &amp; restore</h2>' +
        '<p class="muted">Download a full JSON backup of the school data, or restore a backup file. ' +
        'In demo mode the backup contains everything saved in this browser and importing replaces it. ' +
        'In live mode the backup is assembled from the API; importing is demo-only (the live database is restored by the server admin).</p>' +
        '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:12px">' +
        '<button class="btn" id="export-backup">⬇ Export backup</button>' +
        '<label class="btn secondary" style="margin:0;cursor:pointer">⬆ Import backup<input type="file" id="import-backup" accept="application/json,.json" style="display:none"></label>' +
        '<span class="muted small" id="backup-msg"></span></div></div>';
      $('#school-form').addEventListener('submit', function (e) {
        e.preventDefault();
        var fd = new FormData(e.target);
        var data = {};
        fd.forEach(function (v, k) { data[k] = v; });
        try { localStorage.setItem('sms_school_info', JSON.stringify(data)); toast('School info saved.', 'success'); }
        catch (err) { toast('Could not save school info.', 'error'); }
      });
      affairsUsers.forEach(function (u) {
        api.getAffairsPermissions(u.id, { quiet403: true }).then(function (flags) {
          var box = contentEl.querySelector('.perm-user[data-uid="' + u.id + '"] [data-flags]');
          if (!box) return;
          var merged = Object.assign({}, DEFAULT_AFFAIRS_FLAGS, flags || {});
          box.innerHTML = AFFAIRS_FLAG_LABELS.map(function (f) {
            return '<label class="perm-item"><input type="checkbox" data-flag="' + f.key + '"' + (merged[f.key] ? ' checked' : '') + '> ' + esc(f.label) + '</label>';
          }).join('');
        }).catch(function () { /* leave the loading note */ });
      });
      contentEl.querySelectorAll('[data-save]').forEach(function (b) {
        b.onclick = async function () {
          var uid = b.dataset.save;
          var wrap = contentEl.querySelector('.perm-user[data-uid="' + uid + '"]');
          var flags = {};
          wrap.querySelectorAll('[data-flag]').forEach(function (cb) { flags[cb.dataset.flag] = cb.checked; });
          try { await api.updateAffairsPermissions(uid, flags); toast('Permissions saved.', 'success'); }
          catch (e) { toast(e.message, 'error'); }
        };
      });
      $('#new-affairs').onclick = function () { state.pendingUserRole = 'Affairs'; go('users/new'); };
      // --- backup export / import
      $('#export-backup').onclick = async function () {
        try {
          var payload;
          if (api.mode === 'demo') {
            payload = { app: 'school-management-system', version: 1, exportedAt: new Date().toISOString(), mode: 'demo', data: DemoStore.exportData() };
          } else {
            var lists = {};
            var resources = [
              ['academicYears', api.listAcademicYears], ['stages', api.listStages], ['gradeLevels', api.listGradeLevels],
              ['subjects', api.listSubjects], ['gradeSubjects', api.listGradeSubjects], ['students', api.listStudents],
              ['parents', api.listParents], ['studentParents', api.listStudentParents], ['teachers', api.listTeachers],
              ['classes', api.listClasses], ['enrollments', api.listEnrollments], ['assignments', api.listAssignments],
              ['attendance', api.listAttendance], ['assessments', api.listAssessments], ['grades', api.listGrades],
              ['timetable', api.listTimetable], ['announcements', api.listAnnouncements],
              ['fees', api.listFees], ['payments', api.listPayments], ['notifications', api.listNotifications],
            ];
            for (var i = 0; i < resources.length; i++) {
              try { lists[resources[i][0]] = resources[i][0] === 'notifications' ? await api.listNotifications({ quiet403: true }) : await resources[i][1].call(api, null, { quiet403: true }); }
              catch (e) { lists[resources[i][0]] = []; }
            }
            try { lists.users = await api.listUsers({ quiet403: true }); } catch (e) { lists.users = []; }
            payload = { app: 'school-management-system', version: 1, exportedAt: new Date().toISOString(), mode: 'live', data: lists };
          }
          var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
          var a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'school-backup-' + todayISO() + '.json';
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
          toast('Backup downloaded.', 'success');
        } catch (e) { toast(e.message, 'error'); }
      };
      $('#import-backup').addEventListener('change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file) return;
        if (api.mode !== 'demo') { toast('Import is available in demo mode only. The live database is restored by the server admin.', 'error'); e.target.value = ''; return; }
        if (!confirmDlg('Import this backup? It will replace ALL current demo data in this browser.')) { e.target.value = ''; return; }
        var reader = new FileReader();
        reader.onload = function () {
          try {
            var parsed = JSON.parse(String(reader.result));
            var res = DemoStore.importData(parsed);
            toast('Backup restored: ' + res.students + ' students, ' + res.users + ' user accounts.', 'success');
            state.cache = {};
            refreshNotifBadge();
            go('dashboard');
          } catch (err) { toast(err.message || 'Could not import this backup file.', 'error'); }
          e.target.value = '';
        };
        reader.onerror = function () { toast('Could not read the backup file.', 'error'); e.target.value = ''; };
        reader.readAsText(file);
      });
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
    users: renderUsers,
    'users-new': renderUserNew,
    'access-denied': renderAccessDenied,
    profile: renderProfile,
    settings: renderSettings,
    fees: renderFees,
    notifications: renderNotifications,
    results: renderResults,
  };
  function renderPage(page, param) {
    var fn = PAGES[page] || renderDashboard;
    fn(param);
  }
  window.__go = function (page) { go(page); };
  window.__newUser = function (role) { state.pendingUserRole = role; go('users/new'); };
  // Called by api.js on any unexpected 403 (live or demo): show Access Denied.
  window.__smsForbidden = function () { if (state.user) go('access-denied'); };

  async function init() {
    $('#login-form').addEventListener('submit', function (e) {
      e.preventDefault();
      doLogin($('#login-email').value.trim(), $('#login-password').value);
    });
    var forgotLink = $('#forgot-link');
    if (forgotLink) forgotLink.addEventListener('click', function (e) { e.preventDefault(); showForgot(); });
    var forgotBack = $('#forgot-back');
    if (forgotBack) forgotBack.addEventListener('click', function (e) { e.preventDefault(); showLogin(); });
    var forgotForm = $('#forgot-form');
    if (forgotForm) forgotForm.addEventListener('submit', function (e) { e.preventDefault(); doForgot($('#forgot-email').value.trim()); });
    var resetForm = $('#reset-form');
    if (resetForm) resetForm.addEventListener('submit', function (e) {
      e.preventDefault();
      doReset($('#reset-token').value.trim(), $('#reset-new').value, $('#reset-confirm').value);
    });
    $('#logout-btn').addEventListener('click', logout);
    var bellBtn = $('#notif-bell');
    if (bellBtn) bellBtn.addEventListener('click', function () { go('notifications'); });
    // Deep links and the back button: navigate instead of silently landing
    // on the dashboard. go() syncs the hash with replaceState, which fires
    // no event, so this only runs for genuine hash changes.
    window.addEventListener('hashchange', function () {
      if (!state.user) return;
      go(pageIdFromHash());
    });
    await api.checkLive();
    if (api.user && api.token) {
      // Restore the previous session (flags are re-fetched in enterApp).
      await enterApp(api.user);
    } else {
      showLogin();
    }
    updateModeBadge();
  }
  document.addEventListener('DOMContentLoaded', init);
})();
