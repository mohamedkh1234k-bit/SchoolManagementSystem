// ApiClient — talks to the real backend when it is reachable, otherwise falls
// back to the built-in demo store (demo-data.js) so the whole app works offline.
// The API base URL is a code constant (DEFAULT_API_BASE); override it with
// ?api=<url> in the address bar if the API runs somewhere else.
(function (global) {
  'use strict';

  const DEFAULT_API_BASE = 'http://localhost:5000/api';
  const TOKEN_KEY = 'sms_token';
  const USER_KEY = 'sms_user';
  const BASE_KEY = 'sms_api_base';

  function ApiError(status, code, message) {
    const e = new Error(message || 'Request failed');
    e.status = status; e.code = code;
    return e;
  }

  function ApiClient() {
    const params = new URLSearchParams(location.search);
    this.baseUrl = params.get('api') || localStorage.getItem(BASE_KEY) || DEFAULT_API_BASE;
    this.mode = 'live'; // 'live' | 'demo'
    this.liveChecked = false;
    this.token = localStorage.getItem(TOKEN_KEY) || null;
    this.user = null;
    try { this.user = JSON.parse(localStorage.getItem(USER_KEY) || 'null'); } catch (e) { this.user = null; }
  }

  ApiClient.prototype.setBaseUrl = function (url) {
    this.baseUrl = (url || DEFAULT_API_BASE).replace(/\/+$/, '');
    localStorage.setItem(BASE_KEY, this.baseUrl);
    this.liveChecked = false;
    this.mode = 'live';
  };

  ApiClient.prototype.saveSession = function (token, user) {
    this.token = token; this.user = user;
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  };
  ApiClient.prototype.clearSession = function () {
    this.token = null; this.user = null;
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  };

  // Check whether the live API answers. Cheap: GET /health (no auth needed).
  // NOTE: must never hang — both screens start hidden in index.html and the
  // login screen only appears after this resolves, so a stuck health check
  // leaves a fresh visitor on a blank page. Abort after 2.5s and fall back
  // to demo mode (a visitor's machine has no API on localhost:5000).
  ApiClient.prototype.checkLive = async function () {
    if (this.liveChecked) return this.mode === 'live';
    try {
      var controller = null;
      var signal;
      var timer = null;
      if (typeof AbortController !== 'undefined') {
        controller = new AbortController();
        signal = controller.signal;
        timer = setTimeout(function () { controller.abort(); }, 2500);
      }
      const res = await fetch(this.baseUrl.replace(/\/api\/?$/, '') + '/api/health', { method: 'GET', signal: signal });
      this.mode = res.ok ? 'live' : 'demo';
    } catch (e) {
      this.mode = 'demo';
    } finally {
      if (timer) clearTimeout(timer);
    }
    this.liveChecked = true;
    return this.mode === 'live';
  };

  // A 403 means "logged in but not allowed here": show the Access Denied page
  // (app.js sets window.__smsForbidden). Calls that expect a possible 403
  // (loadAll's per-role fetches, the Affairs flags lookup) pass
  // { quiet403: true } so they can handle it themselves instead.
  function notifyForbidden() {
    if (typeof global.__smsForbidden === 'function') {
      try { global.__smsForbidden(); } catch (e) { /* ignore */ }
    }
  }

  ApiClient.prototype.request = async function (method, path, body, opts) {
    await this.checkLive();
    if (this.mode === 'demo') return this.demoRequest(method, path, body, opts);
    const url = this.baseUrl + '/' + path.replace(/^\/+/, '');
    let res;
    try {
      res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(this.token ? { Authorization: 'Bearer ' + this.token } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (e) {
      // Backend went away mid-session: switch to demo mode and retry there.
      this.mode = 'demo';
      return this.demoRequest(method, path, body, opts);
    }
    let payload = null;
    try { payload = await res.json(); } catch (e) { payload = null; }
    if (!res.ok || (payload && payload.isSuccess === false)) {
      if (res.status === 403 && !(opts && opts.quiet403)) notifyForbidden();
      const err = (payload && payload.error) || {};
      throw ApiError(res.status, err.code || 'REQUEST_FAILED', err.message || ('Request failed (' + res.status + ')'));
    }
    return payload ? payload.data : null;
  };

  ApiClient.prototype.demoRequest = async function (method, path, body, opts) {
    try {
      return await global.DemoStore.request(method, path, body, this.user);
    } catch (e) {
      if (e.status === 403 && !(opts && opts.quiet403)) notifyForbidden();
      throw ApiError(e.status || 400, e.code || 'DEMO_ERROR', e.message);
    }
  };

  // --- auth
  // The real backend returns LinkedStudentId / LinkedTeacherId / LinkedParentId;
  // the demo store returns a single linkedId. Normalize to linkedId so the app
  // (menu, dashboards, ownership checks) works the same in both modes.
  function normalizeUser(u) {
    if (!u) return u;
    if (u.linkedId === undefined || u.linkedId === null) {
      u.linkedId = u.linkedStudentId || u.linkedTeacherId || u.linkedParentId || null;
    }
    return u;
  }
  ApiClient.prototype.login = async function (email, password) {
    const data = await this.request('POST', 'auth/login', { email, password });
    // In demo mode the token is a demo token; keep it the same way.
    this.saveSession(data.token, normalizeUser(data.user));
    return this.user;
  };
  ApiClient.prototype.logout = function () { this.clearSession(); };

  // --- generic helpers (opts is passed through to request; { quiet403: true }
  // suppresses the Access Denied navigation for calls that expect a 403)
  ApiClient.prototype.list = function (resource, query, opts) {
    let p = resource;
    if (query) {
      const qs = new URLSearchParams(query).toString();
      if (qs) p += '?' + qs;
    }
    return this.request('GET', p, undefined, opts);
  };
  ApiClient.prototype.get = function (resource, id, opts) { return this.request('GET', resource + '/' + id, undefined, opts); };
  ApiClient.prototype.create = function (resource, body, opts) { return this.request('POST', resource, body, opts); };
  ApiClient.prototype.update = function (resource, id, body, opts) { return this.request('PUT', resource + '/' + id, body, opts); };
  ApiClient.prototype.remove = function (resource, id, opts) { return this.request('DELETE', resource + '/' + id, undefined, opts); };

  // --- resource shortcuts (same names as the API)
  const R = ['academic-years', 'stages', 'grade-levels', 'subjects', 'grade-subjects',
    'students', 'parents', 'student-parents', 'teachers', 'classes', 'enrollments',
    'assignments', 'attendance', 'assessments', 'grades', 'timetable', 'announcements',
    'fees', 'payments'];
  R.forEach(function (r) {
    const camel = r.replace(/-([a-z])/g, function (_, c) { return c.toUpperCase(); });
    ApiClient.prototype['list' + camel[0].toUpperCase() + camel.slice(1)] = function (q, opts) { return this.list(r, q, opts); };
    ApiClient.prototype['get' + camel[0].toUpperCase() + camel.slice(1)] = function (id, opts) { return this.get(r, id, opts); };
    ApiClient.prototype['create' + camel[0].toUpperCase() + camel.slice(1)] = function (body, opts) { return this.create(r, body, opts); };
    ApiClient.prototype['update' + camel[0].toUpperCase() + camel.slice(1)] = function (id, body, opts) { return this.update(r, id, body, opts); };
    ApiClient.prototype['delete' + camel[0].toUpperCase() + camel.slice(1)] = function (id, opts) { return this.remove(r, id, opts); };
  });

  // --- special actions
  ApiClient.prototype.transferEnrollment = function (id, classId) {
    return this.request('POST', 'enrollments/' + id + '/transfer', { classId });
  };
  ApiClient.prototype.linkParent = function (body) { return this.create('student-parents', body); };
  ApiClient.prototype.dashboard = function (kind) { return this.request('GET', 'dashboards/' + kind); };
  ApiClient.prototype.reportAttendance = function () { return this.request('GET', 'reports/attendance'); };
  ApiClient.prototype.reportGrades = function () { return this.request('GET', 'reports/grades'); };
  ApiClient.prototype.reportFees = function () { return this.request('GET', 'reports/fees'); };
  ApiClient.prototype.reportStudents = function () { return this.request('GET', 'reports/students'); };
  ApiClient.prototype.reportResults = function (studentId) { return this.request('GET', 'reports/results?studentId=' + encodeURIComponent(studentId)); };

  // --- notifications inbox (Parent/Student own; Admin all)
  ApiClient.prototype.listNotifications = function (opts) { return this.request('GET', 'notifications', undefined, opts); };
  ApiClient.prototype.markNotificationRead = function (id) { return this.request('PUT', 'notifications/' + id + '/read', {}); };
  ApiClient.prototype.markAllNotificationsRead = function () { return this.request('POST', 'notifications/read-all', {}); };

  // --- user accounts & access (spec contract; no public self-registration —
  // register is an operator-only action, Admin or Affairs within its flags)
  ApiClient.prototype.registerUser = function (body) { return this.request('POST', 'auth/register', body); };
  ApiClient.prototype.listUsers = function (opts) { return this.request('GET', 'auth/users', undefined, opts); };
  ApiClient.prototype.activateUser = function (id) { return this.request('POST', 'auth/users/' + id + '/activate', {}); };
  ApiClient.prototype.deactivateUser = function (id) { return this.request('POST', 'auth/users/' + id + '/deactivate', {}); };
  ApiClient.prototype.resetUserPassword = function (id) { return this.request('POST', 'auth/users/' + id + '/reset-password', {}); };
  ApiClient.prototype.getAffairsPermissions = function (userId, opts) { return this.request('GET', 'admin/affairs-permissions/' + userId, undefined, opts); };
  ApiClient.prototype.updateAffairsPermissions = function (userId, flags) { return this.request('PUT', 'admin/affairs-permissions/' + userId, flags); };
  ApiClient.prototype.changePassword = function (body) { return this.request('POST', 'auth/change-password', body); };
  ApiClient.prototype.forgotPassword = function (email) { return this.request('POST', 'auth/forgot-password', { email: email }); };
  ApiClient.prototype.resetPassword = function (token, newPassword) { return this.request('POST', 'auth/reset-password', { token: token, newPassword: newPassword }); };

  global.api = new ApiClient();
  global.ApiClient = ApiClient;
})(window);
