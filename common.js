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
  window.VP = { sb: sb, $: $, ctx: ctx, logEvent: logEvent, idle: idle, signOutTo: signOutTo };
})();
