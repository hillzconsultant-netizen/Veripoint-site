(function () {
  var VP = window.VP, h = VP.h, rpc = VP.rpc, when = VP.when;
  var TIER = { super_admin: 'Super Admin', admin: 'Admin', staff: 'Staff' };
  (async function () {
    var L = await VPL.boot({ page: 'admins', title: 'Administrators & permissions' }); if (!L) return;
    var main = L.main;
    if (!L.can('admins.manage')) { main.append(h('div', { class: 'card' }, 'You do not have permission to manage administrators.')); return; }
    var isSuper = L.ctx.tier === 'super_admin', body = h('tbody'), msg = h('div', { class: 'err', role: 'alert' }), data = null;
    var addBtn = h('button', { class: 'b p', type: 'button', onclick: function () { openAdd(); } }, 'Add administrator');
    main.append(h('h1', {}, 'Administrators & permissions'), h('p', { class: 'sub' }, 'See who has access to this panel and what each person may do. Use “Add administrator” to give a new person access.'), h('div', { style: 'margin:0 0 14px' }, addBtn), msg,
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
    function openAdd() {
      closeDetail();
      var dr = h('div', { class: 'dr', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Add administrator' });
      dim = h('div', { class: 'dim', onclick: function (e) { if (e.target === dim && !dr.dataset.busy) closeDetail(); } }, dr); document.body.append(dim); document.addEventListener('keydown', esc);
      var nm = h('input', { class: 'in', id: 'n-name', type: 'text', maxlength: '100', autocomplete: 'off' }), em = h('input', { class: 'in', id: 'n-email', type: 'email', maxlength: '254', autocomplete: 'off' });
      var tier = h('select', { id: 'n-tier' }, h('option', { value: 'staff' }, 'Staff'), h('option', { value: 'admin' }, 'Admin'), isSuper ? h('option', { value: 'super_admin' }, 'Super Admin (all permissions)') : null);
      var boxes = [], list = h('div', {}), m = h('div', { role: 'alert' });
      data.catalog.forEach(function (c) {
        var cb = h('input', { type: 'checkbox', id: 'np-' + c.code, value: c.code, style: 'width:18px;height:18px;flex:none;margin:3px 0 0;padding:0' }), noManage = c.code === 'admins.manage' && !isSuper;
        cb.disabled = noManage; boxes.push(cb);
        list.append(h('div', { class: 'li' }, h('label', { for: 'np-' + c.code, style: 'display:flex;gap:12px;align-items:flex-start;margin:0;font-weight:400;text-align:left' }, cb,
          h('span', { style: 'flex:1;min-width:0;text-align:left' }, h('b', {}, c.code), h('div', { class: 'sub2' }, c.description || '', noManage ? ' (only a Super Admin can give this)' : '')))));
      });
      function sync() { var sup = tier.value === 'super_admin'; boxes.forEach(function (b) { if (sup) { b.checked = true; b.disabled = true; } else { b.disabled = b.value === 'admins.manage' && !isSuper; } }); }
      tier.addEventListener('change', sync);
      var go = h('button', { class: 'b p', type: 'button' }, 'Create administrator');
      go.addEventListener('click', async function () {
        m.textContent = ''; m.className = 'err';
        var email = em.value.trim().toLowerCase(), perms = boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.value; });
        if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(email)) { m.textContent = 'Enter a valid email address.'; return; }
        if (!perms.length) { m.textContent = 'Choose at least one permission.'; return; }
        if (!window.confirm('Create an administrator account for ' + email + '?')) return;
        go.disabled = true; dr.dataset.busy = '1';
        try {
          var sess = await VP.sb.auth.getSession(); var tok = sess.data.session && sess.data.session.access_token; if (!tok) throw new Error('Please sign in again.');
          var res = await fetch(window.VP_CONFIG.url + '/functions/v1/create-admin', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok, apikey: window.VP_CONFIG.key },
            body: JSON.stringify({ email: email, full_name: nm.value.trim(), tier: tier.value, permissions: perms }) });
          var out = {}; try { out = await res.json(); } catch (_) {}
          if (!res.ok) throw new Error(out.error || 'Could not create the administrator.');
          done(out);
        } catch (e) { m.textContent = e.message; go.disabled = false; delete dr.dataset.busy; }
      });
      function done(out) {
        delete dr.dataset.busy; dr.replaceChildren();
        var pw = h('input', { class: 'in', type: 'text', readonly: 'readonly', value: out.temporary_password, 'aria-label': 'Temporary password', style: 'font-family:monospace;font-size:16px', onfocus: function () { this.select(); } });
        var cm = h('div', { role: 'status', class: 'okm' }), cp = h('button', { class: 'b s', type: 'button' }, 'Copy password');
        cp.addEventListener('click', async function () { try { await navigator.clipboard.writeText(out.temporary_password); cm.textContent = 'Copied.'; } catch (_) { pw.select(); cm.textContent = 'Press Ctrl+C to copy.'; } });
        dr.append(h('h2', {}, 'Administrator created'), h('div', { class: 'sec' }, h('h3', {}, out.email),
          h('p', { class: 'sub', style: 'margin:0 0 10px' }, 'Level: ' + (TIER[out.tier] || out.tier)),
          h('p', { style: 'margin:0 0 8px' }, h('b', {}, 'Temporary password. It is shown only once.')), pw, h('div', { class: 'row' }, cp), cm,
          h('p', { class: 'sub', style: 'margin:12px 0 0' }, 'Send it to the person privately (not by a public group). They sign in at /admin/login and set up two-step verification. Once they are in, ask them to change it using “Forgot password” on the sign-in page.')),
          h('div', { class: 'row', style: 'margin-top:14px' }, h('button', { class: 'b p', type: 'button', onclick: function () { closeDetail(); load(); } }, 'Done')));
      }
      dr.append(h('button', { class: 'b g x', type: 'button', onclick: closeDetail }, 'Close'), h('h2', {}, 'Add administrator'),
        h('div', { class: 'sec' }, h('h3', {}, 'Person'), h('label', { for: 'n-name' }, 'Full name (optional)'), nm, h('label', { for: 'n-email' }, 'Email address (a new address, not used on Veripoint before)'), em, h('label', { for: 'n-tier' }, 'Level'), tier),
        h('div', { class: 'sec' }, h('h3', {}, 'Permissions'), list), h('div', { style: 'margin-top:14px' }, go, m));
    }
    load();
  })();
})();
