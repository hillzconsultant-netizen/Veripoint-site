(function () {
  var VP = window.VP, h = VP.h, rpc = VP.rpc, when = VP.when;
  var TIER = { super_admin: 'Super Admin', admin: 'Admin', staff: 'Staff' };
  (async function () {
    var L = await VPL.boot({ page: 'admins', title: 'Administrators & permissions' }); if (!L) return;
    var main = L.main;
    if (!L.can('admins.manage')) { main.append(h('div', { class: 'card' }, 'You do not have permission to manage administrators.')); return; }
    var isSuper = L.ctx.tier === 'super_admin', body = h('tbody'), msg = h('div', { class: 'err', role: 'alert' }), data = null;
    main.append(h('h1', {}, 'Administrators & permissions'), h('p', { class: 'sub' }, 'See who has access to this panel and what each person may do. Adding new administrators comes in the next part.'), msg,
      h('div', { class: 'tw' }, h('table', { class: 't' }, h('thead', {}, h('tr', {}, ['Name', 'Level', 'Status', 'Permissions', 'Last sign-in'].map(function (c) { return h('th', {}, c); }))), body)));
    async function load() {
      msg.textContent = '';
      try {
        data = await rpc('admin_list_admins', {}); body.replaceChildren();
        data.admins.forEach(function (a) {
          body.append(h('tr', { tabindex: 0, role: 'button', 'aria-label': 'Open ' + (a.name || a.email), onclick: function () { openDetail(a); }, onkeydown: function (e) { if (e.key === 'Enter') openDetail(a); } },
            h('td', {}, a.name || '—', h('div', { class: 'sub2' }, a.email || '')), h('td', {}, TIER[a.tier] || a.tier), h('td', {}, h('span', { class: 'st ' + (a.active ? 'approved' : 'off') }, a.active ? 'Active' : 'Inactive')),
            h('td', {}, a.tier === 'super_admin' ? 'All' : String(a.permissions.length) + ' of ' + data.catalog.length), h('td', {}, a.last_login_at ? when(a.last_login_at) : '—')));
        });
      } catch (e) { msg.textContent = e.message; }
    }
    var dim = null;
    function closeDetail() { if (dim) { dim.remove(); dim = null; document.removeEventListener('keydown', esc); } }
    function esc(e) { if (e.key === 'Escape') closeDetail(); }
    function openDetail(a) {
      closeDetail();
      var dr = h('div', { class: 'dr', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Administrator details' });
      dim = h('div', { class: 'dim', onclick: function (e) { if (e.target === dim) closeDetail(); } }, dr); document.body.append(dim); document.addEventListener('keydown', esc);
      var self = a.id === L.ctx.user_id, locked = a.tier === 'super_admin' || self;
      dr.append(h('button', { class: 'b g x', type: 'button', onclick: closeDetail }, 'Close'), h('h2', {}, a.name || a.email || 'Administrator'),
        h('div', { class: 'sub', style: 'margin:6px 0 0' }, (TIER[a.tier] || a.tier) + (a.email ? ' · ' + a.email : '')));
      var s = h('div', { class: 'sec' }, h('h3', {}, 'Permissions'));
      if (a.tier === 'super_admin') s.append(h('p', { class: 'sub', style: 'margin:0' }, 'A Super Admin always has every permission.'));
      else if (self) s.append(h('p', { class: 'sub', style: 'margin:0 0 8px' }, 'You cannot change your own permissions.'));
      var boxes = [];
      data.catalog.forEach(function (c) {
        var has = a.tier === 'super_admin' || a.permissions.indexOf(c.code) >= 0;
        var cb = h('input', { type: 'checkbox', id: 'p-' + c.code, value: c.code, style: 'width:18px;height:18px;flex:none;margin:3px 0 0;padding:0' }); cb.checked = has;
        var noManage = c.code === 'admins.manage' && !isSuper;
        cb.disabled = locked || noManage; boxes.push(cb);
        s.append(h('div', { class: 'li' }, h('label', { for: 'p-' + c.code, style: 'display:flex;gap:12px;align-items:flex-start;margin:0;font-weight:400;text-align:left' }, cb,
          h('span', { style: 'flex:1;min-width:0;text-align:left' }, h('b', {}, c.code), h('div', { class: 'sub2' }, c.description || '', noManage ? ' (only a Super Admin can change this)' : '')))));
      });
      var m = h('div', { role: 'alert' });
      if (!locked) {
        var sv = h('button', { class: 'b p', type: 'button' }, 'Save permissions');
        sv.addEventListener('click', async function () {
          sv.disabled = true; m.textContent = '';
          try { await rpc('admin_set_admin_permissions', { p_user: a.id, p_perms: boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.value; }) }); closeDetail(); load(); }
          catch (e) { m.className = 'err'; m.textContent = e.message; sv.disabled = false; }
        });
        s.append(h('div', { class: 'row' }, sv), m);
      }
      dr.append(s);
      var targetManage = a.permissions.indexOf('admins.manage') >= 0;
      if (!self && (isSuper || (a.tier !== 'super_admin' && !targetManage))) {
        var s2 = h('div', { class: 'sec' }, h('h3', {}, 'Access')), m2 = h('div', { role: 'alert' }), to = !a.active, label = to ? 'Reactivate administrator' : 'Deactivate administrator';
        s2.append(h('p', { class: 'sub', style: 'margin:0 0 8px' }, to ? 'This administrator is inactive and cannot use the admin panel.' : 'Deactivating takes effect immediately: this person can no longer use the admin panel. Their history stays in the activity log.'));
        var ab = h('button', { class: 'b ' + (to ? 'p' : 's'), type: 'button' }, label);
        ab.addEventListener('click', async function () {
          if (!window.confirm(label + ' — ' + (a.name || a.email) + '?')) return;
          ab.disabled = true; m2.textContent = '';
          try { await rpc('admin_set_admin_active', { p_user: a.id, p_active: to }); closeDetail(); load(); }
          catch (e) { m2.className = 'err'; m2.textContent = e.message; ab.disabled = false; }
        });
        s2.append(h('div', { class: 'row' }, ab), m2); dr.append(s2);
      }
    }
    load();
  })();
})();
