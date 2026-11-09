(function () {
  var C = window.VP_CONFIG;
  var sb = window.supabase.createClient(C.url, C.key, {
    auth: { flowType: 'implicit', storage: window.sessionStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  var $ = function (s) { return document.querySelector(s); };
  async function ctx() { var r = await sb.rpc('admin_context'); return r.error ? null : r.data; }
  async function logEvent(e) { try { await sb.rpc('admin_session_event', { p_event: e }); } catch (_) {} }
  function idle(onIdle) {
    var t, ms = (C.idleMinutes || 30) * 60000;
    function reset() { clearTimeout(t); t = setTimeout(onIdle, ms); }
    ['click', 'keydown', 'pointerdown', 'scroll', 'visibilitychange'].forEach(function (ev) { addEventListener(ev, reset, { passive: true }); });
    reset();
  }
  async function signOutTo(reason) {
    window.VP.leaving = true;
    await logEvent(reason || 'logout');
    await sb.auth.signOut();
    try { sessionStorage.clear(); } catch (_) {}
    location.replace('/admin/login' + (reason === 'idle_timeout' ? '?expired=1' : ''));
  }

  function h(tag, attrs) {
    var e = document.createElement(tag); attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k]; if (v == null || v === false) return;
      if (k === 'class') e.className = v; else if (k.indexOf('on') === 0) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
    });
    Array.prototype.slice.call(arguments, 2).flat(Infinity).forEach(function (c) { if (c == null || c === false) return; e.append(c.nodeType ? c : document.createTextNode(String(c))); });
    return e;
  }
  function friendly(m) {
    m = String(m || ''); if (/Not permitted/i.test(m)) return 'You do not have permission to do that.';
    return m.replace(/^VPERR:\s*/, '') || 'Something went wrong. Please try again.';
  }
  async function rpc(name, args) { var r = await sb.rpc(name, args || {}); if (r.error) throw new Error(friendly(r.error.message)); return r.data; }
  function money(n) { return n == null ? '—' : '₦' + Number(n).toLocaleString('en-NG'); }
  function when(x) { return x ? new Date(x).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' }) : '—'; }
  window.VP = { h: h, rpc: rpc, money: money, when: when, friendly: friendly, sb: sb, $: $, ctx: ctx, logEvent: logEvent, idle: idle, signOutTo: signOutTo };
})();
