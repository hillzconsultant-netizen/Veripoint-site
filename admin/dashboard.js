(function () {
  var sb = VP.sb, $ = VP.$;
  var TIER = { super_admin: 'Super Admin', admin: 'Admin', staff: 'Staff' };
  function text(el, t) { el.textContent = t; }
  async function guard() {
    var s = await sb.auth.getSession();
    if (!s.data.session) { location.replace('/admin/login'); return null; }
    var c = await VP.ctx();
    if (!c) { await sb.auth.signOut(); try { sessionStorage.clear(); } catch (_) {} location.replace('/admin/login'); return null; }
    return { c: c, email: s.data.session.user.email };
  }
  (async function () {
    var g = await guard(); if (!g) return;
    text($('#who'), g.email); text($('#tier'), TIER[g.c.tier] || g.c.tier);
    text($('#hello'), 'Welcome' + (g.c.full_name ? ', ' + g.c.full_name : '') + '.');
    text($('#idle'), String(VP_CONFIG.idleMinutes || 30));
    var box = $('#perms');
    (g.c.permissions || []).forEach(function (p) { var s = document.createElement('span'); s.className = 'chip'; s.textContent = p; box.appendChild(s); });
    if (!(g.c.permissions || []).length) text(box, 'No permissions assigned yet. Ask the Super Admin.');
    var r = await sb.from('services').select('id', { count: 'exact', head: true });
    text($('#n-svc'), r.error ? 'n/a' : String(r.count));
    $('#gate').hidden = true; $('#app').hidden = false;
    $('#out').onclick = function () { VP.signOutTo('logout'); };
    VP.idle(function () { VP.signOutTo('idle_timeout'); });
    setInterval(async function () { if (!(await VP.ctx())) { await sb.auth.signOut(); location.replace('/admin/login'); } }, 300000);
    sb.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_OUT' && !VP.leaving) location.replace('/admin/login'); });
  })();
})();
