(function () {
  var VP = window.VP, h = VP.h, sb = VP.sb;
  var TIER = { super_admin: 'Super Admin', admin: 'Admin', staff: 'Staff' };
  var LIVE = [
    ['dashboard', 'Dashboard', '/admin/dashboard', null],
    ['applications', 'Service Applications', '/admin/applications', ['applications.view']],
    ['services', 'Service Management', '/admin/services', ['services.manage', 'pricing.manage']],
    ['agents', 'Agent Applications', '/admin/agents', ['agents.review']],
    ['customers', 'Customer Management', '/admin/customers', ['customers.view']],
    ['admins', 'Administrators & Permissions', '/admin/admins', ['admins.manage']],
    ['notifications', 'Notifications', '/admin/notifications', null],
    ['documents', 'Document Management', '/admin/documents', ['documents.review', 'documents.send', 'applications.view']],
    ['payments', 'Payments & Finance', '/admin/payments', ['finance.view']],
    ['commissions', 'Referral Commissions', '/admin/commissions', ['agents.review']],
    ['reviews', 'Reviews', '/admin/reviews', ['reviews.moderate']],
    ['reports', 'Reports', '/admin/reports', ['reports.view']],
    ['activity', 'Activity Monitoring', '/admin/activity', ['audit.view']]
  ];
  var SOON = [
    ['Website Management', ['website.edit', 'website.publish']], 
   
    ['Settings', ['settings.manage']]
  ];
  async function unreadCount() {
    try {
      var n = await sb.from('admin_notifications').select('id').order('created_at', { ascending: false }).limit(200);
      var r = await sb.from('admin_notification_reads').select('notification_id');
      if (n.error || r.error) return 0;
      var seen = {}; (r.data || []).forEach(function (x) { seen[x.notification_id] = 1; });
      return (n.data || []).filter(function (x) { return !seen[x.id]; }).length;
    } catch (_) { return 0; }
  }
  async function boot(opts) {
    var s = await sb.auth.getSession();
    if (!s.data.session) { location.replace('/admin/login'); return null; }
    var ctx = await VP.ctx();
    if (!ctx) { await sb.auth.signOut(); try { sessionStorage.clear(); } catch (_) {} location.replace('/admin/login'); return null; }
    var perms = ctx.permissions || [], can = function (p) { return perms.indexOf(p) >= 0; };
    var nav = h('nav', { 'aria-label': 'Administration' });
    LIVE.forEach(function (i) { if (!i[3] || i[3].some(can)) nav.append(h('a', { href: i[2], class: 'nv' + (i[0] === opts.page ? ' on' : ''), 'aria-current': i[0] === opts.page ? 'page' : null }, i[1])); });
    var soon = SOON.filter(function (i) { return i[1].some(can); });
    if (soon.length) { nav.append(h('div', { class: 'nvh' }, 'Coming in the next steps')); soon.forEach(function (i) { nav.append(h('div', { class: 'nv soon', 'aria-disabled': 'true' }, i[0])); }); }
    var side = h('aside', { class: 'sb', id: 'sb' }, h('img', { class: 'logo', src: '/admin/logo.png', alt: 'Veripoint Technologies' }), nav,
      h('button', { class: 'b g out', type: 'button', onclick: function () { VP.signOutTo('logout'); } }, 'Sign out'));
    var main = h('main', { class: 'page', id: 'main' });
    var cnt = h('span', { 'aria-live': 'polite', style: 'position:absolute;top:-7px;right:-7px;background:#d93025;color:#fff;border-radius:10px;padding:1px 6px;font-size:11px;font-weight:700', hidden: 'hidden' });
    var bell = h('a', { href: '/admin/notifications', class: 'b g', style: 'position:relative;margin-right:12px;text-decoration:none', title: 'Notifications', 'aria-label': 'Notifications' }, '\uD83D\uDD14', cnt);
    async function refreshBell() { var n = await unreadCount(); cnt.textContent = n > 99 ? '99+' : String(n); cnt.hidden = !n; }
    refreshBell(); setInterval(refreshBell, 60000);
    var top = h('header', { class: 'tb' }, h('button', { class: 'b g menu', type: 'button', 'aria-label': 'Menu', onclick: function () { side.classList.toggle('open'); } }, 'Menu'),
      h('div', { class: 'ttl' }, opts.title), bell, h('div', { class: 'who' }, h('span', {}, s.data.session.user.email), h('span', { class: 'badge' }, TIER[ctx.tier] || ctx.tier)));
    var root = document.getElementById('root'); root.replaceChildren(h('div', { class: 'app' }, side, h('div', { class: 'mn' }, top, main)));
    document.getElementById('gate').hidden = true; root.hidden = false;
    VP.idle(function () { VP.signOutTo('idle_timeout'); });
    setInterval(async function () { if (!(await VP.ctx())) { await sb.auth.signOut(); location.replace('/admin/login'); } }, 300000);
    sb.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_OUT' && !VP.leaving) location.replace('/admin/login'); });
    return { ctx: ctx, main: main, can: can, email: s.data.session.user.email };
  }
  window.VPL = { boot: boot };
})();
