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
    ['activity', 'Activity Monitoring', '/admin/activity', ['audit.view']]
  ];
  var SOON = [
    ['Website Management', ['website.edit', 'website.publish']], 
    ['Document Management', ['documents.send']], ['Notifications', ['notifications.send']],
    ['Payments & Finance', ['finance.view']], ['Reports', ['reports.view']], ['Settings', ['settings.manage']]
  ];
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
    var top = h('header', { class: 'tb' }, h('button', { class: 'b g menu', type: 'button', 'aria-label': 'Menu', onclick: function () { side.classList.toggle('open'); } }, 'Menu'),
      h('div', { class: 'ttl' }, opts.title), h('div', { class: 'who' }, h('span', {}, s.data.session.user.email), h('span', { class: 'badge' }, TIER[ctx.tier] || ctx.tier)));
    var root = document.getElementById('root'); root.replaceChildren(h('div', { class: 'app' }, side, h('div', { class: 'mn' }, top, main)));
    document.getElementById('gate').hidden = true; root.hidden = false;
    VP.idle(function () { VP.signOutTo('idle_timeout'); });
    setInterval(async function () { if (!(await VP.ctx())) { await sb.auth.signOut(); location.replace('/admin/login'); } }, 300000);
    sb.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_OUT' && !VP.leaving) location.replace('/admin/login'); });
    return { ctx: ctx, main: main, can: can, email: s.data.session.user.email };
  }
  window.VPL = { boot: boot };
})();
