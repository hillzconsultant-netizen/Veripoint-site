(function () {
  var VP = window.VP, h = VP.h, rpc = VP.rpc, when = VP.when, money = VP.money;
  var ROLE = { customer: 'Customer', agent_applicant: 'Agent applicant', agent: 'Agent' };
  var dash = function (v) { return v == null || v === '' ? '—' : String(v); };
  var badge = function (s) { return h('span', { class: 'st ' + (s === 'active' ? 'approved' : s === 'suspended' ? 'rejected' : s) }, String(s).replace(/_/g, ' ')); };
  (async function () {
    var L = await VPL.boot({ page: 'customers', title: 'Customer management' }); if (!L) return;
    var main = L.main;
    if (!L.can('customers.view')) { main.append(h('div', { class: 'card' }, 'You do not have permission to view customers.')); return; }
    var st = { q: '', role: '', status: '', page: 0, size: 25, total: 0 };
    function sel(id, label, opts) { return h('select', { id: id, 'aria-label': label }, opts.map(function (o) { return h('option', { value: o[0] }, o[1]); })); }
    var selR = sel('f-r', 'Filter by account type', [['', 'All account types'], ['customer', 'Customers'], ['agent_applicant', 'Agent applicants'], ['agent', 'Agents']]);
    var selS = sel('f-s', 'Filter by status', [['', 'All statuses'], ['active', 'Active'], ['suspended', 'Suspended']]);
    var inQ = h('input', { class: 'in', id: 'f-q', type: 'search', placeholder: 'Name, email or phone', 'aria-label': 'Search customers', style: 'min-width:240px' });
    var body = h('tbody'), info = h('span'), msg = h('div', { class: 'err', role: 'alert' });
    var prev = h('button', { class: 'b s', type: 'button', onclick: function () { st.page--; load(); } }, 'Previous');
    var next = h('button', { class: 'b s', type: 'button', onclick: function () { st.page++; load(); } }, 'Next');
    function apply() { st.q = inQ.value.trim(); st.role = selR.value; st.status = selS.value; st.page = 0; load(); }
    selR.addEventListener('change', apply); selS.addEventListener('change', apply); inQ.addEventListener('keydown', function (e) { if (e.key === 'Enter') apply(); });
    main.append(h('h1', {}, 'Customer management'), h('p', { class: 'sub' }, 'Customers, agent applicants and agents. Administrator accounts are managed elsewhere.'),
      h('div', { class: 'bar' }, h('div', {}, h('label', { for: 'f-r' }, 'Account type'), selR), h('div', {}, h('label', { for: 'f-s' }, 'Status'), selS), h('div', {}, h('label', { for: 'f-q' }, 'Search'), inQ), h('button', { class: 'b p', type: 'button', onclick: apply }, 'Search')),
      msg, h('div', { class: 'tw' }, h('table', { class: 't' }, h('thead', {}, h('tr', {}, ['Name', 'Account type', 'Orders', 'Status', 'Joined', 'Last sign-in'].map(function (c) { return h('th', {}, c); }))), body)),
      h('div', { class: 'pg' }, info, h('div', { style: 'display:flex;gap:8px' }, prev, next)));
    async function load() {
      msg.textContent = '';
      try {
        var r = await rpc('admin_list_customers', { p_search: st.q || null, p_role: st.role || null, p_status: st.status || null, p_limit: st.size, p_offset: st.page * st.size });
        st.total = r.total; body.replaceChildren();
        if (!r.rows.length) body.append(h('tr', {}, h('td', { colspan: 6, class: 'empty' }, (st.q || st.role || st.status) ? 'No accounts match your search.' : 'No customers yet. They will appear here once people sign up.')));
        r.rows.forEach(function (x) {
          body.append(h('tr', { tabindex: 0, role: 'button', 'aria-label': 'Open ' + (x.full_name || x.email || 'account'), onclick: function () { openDetail(x.id); }, onkeydown: function (e) { if (e.key === 'Enter') openDetail(x.id); } },
            h('td', {}, x.full_name || '—', h('div', { class: 'sub2' }, x.email || '')), h('td', {}, ROLE[x.role] || x.role), h('td', {}, String(x.order_count)), h('td', {}, badge(x.status)), h('td', {}, when(x.created_at)), h('td', {}, x.last_login_at ? when(x.last_login_at) : '—')));
        });
        var from = st.total ? st.page * st.size + 1 : 0, to = Math.min(st.total, (st.page + 1) * st.size);
        info.textContent = st.total ? 'Showing ' + from + ' to ' + to + ' of ' + st.total : '0 accounts';
        prev.disabled = st.page === 0; next.disabled = to >= st.total;
      } catch (e) { msg.textContent = e.message; }
    }
    var dim = null;
    function closeDetail() { if (dim) { dim.remove(); dim = null; document.removeEventListener('keydown', esc); } }
    function esc(e) { if (e.key === 'Escape') closeDetail(); }
    async function openDetail(id) {
      closeDetail();
      var dr = h('div', { class: 'dr', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Account details' }, h('p', {}, 'Loading…'));
      dim = h('div', { class: 'dim', onclick: function (e) { if (e.target === dim) closeDetail(); } }, dr); document.body.append(dim); document.addEventListener('keydown', esc);
      await show(id, dr);
    }
    async function show(id, dr) {
      try { var d = await rpc('admin_customer_detail', { p_user: id }); dr.replaceChildren(); render(d, dr, function () { return show(id, dr); }); }
      catch (e) { dr.replaceChildren(h('button', { class: 'b g x', type: 'button', onclick: closeDetail }, 'Close'), h('p', { class: 'err' }, e.message)); }
    }
    function section(t) { return h('div', { class: 'sec' }, h('h3', {}, t)); }
    function render(d, dr, refresh) {
      var p = d.profile;
      dr.append(h('button', { class: 'b g x', type: 'button', onclick: closeDetail }, 'Close'), h('h2', {}, p.full_name || p.email || 'Account'), h('div', { class: 'sub', style: 'margin:6px 0 0' }, (ROLE[p.role] || p.role) + ' · ', badge(p.status)));
      var s1 = section('Account'), dl = h('dl', { class: 'kv' });
      [['Name', dash(p.full_name)], ['Email', dash(p.email)], ['Phone', dash(p.phone)], ['Joined', when(p.created_at)], ['Last sign-in', p.last_login_at ? when(p.last_login_at) : '—']].forEach(function (x) { dl.append(h('dt', {}, x[0]), h('dd', {}, x[1])); });
      if (d.agent_application) { dl.append(h('dt', {}, 'Agent application'), h('dd', {}, d.agent_application.reference + ' (' + String(d.agent_application.status).replace(/_/g, ' ') + ')')); }
      s1.append(dl); dr.append(s1);

      var s2 = section('Orders');
      if (!d.orders.length) s2.append(h('p', { class: 'sub', style: 'margin:0' }, 'No orders yet.'));
      d.orders.forEach(function (o) {
        s2.append(h('div', { class: 'li' }, o.reference + ' · ' + (o.bundle_name || (o.items + (o.items === 1 ? ' service' : ' services'))), o.account_type === 'agent' ? ' · agent order' : '',
          h('div', {}, o.total_charged == null ? 'Fee to be confirmed' : money(o.total_charged), ' · ', badge(o.payment_status)), h('div', { class: 'm' }, when(o.created_at))));
      });
      dr.append(s2);

      var s3 = section('Account access');
      if (!L.can('customers.manage') && !L.can('agents.review')) { s3.append(h('p', { class: 'sub', style: 'margin:0' }, 'You can view this account but not change its status.')); }
      else {
        var suspended = p.status === 'suspended', to = suspended ? 'active' : 'suspended', label = suspended ? 'Reactivate account' : 'Suspend account';
        s3.append(h('p', { class: 'sub', style: 'margin:0 0 8px' }, suspended ? 'This account is suspended and cannot place orders.' : 'Suspending stops this account from placing orders. The person is notified with your note.'));
        var nt = h('textarea', { class: 'in', 'aria-label': 'Note to the account holder', maxlength: '500', placeholder: suspended ? 'Optional note' : 'Reason (required, the person sees it)' }), m = h('div', { role: 'alert' });
        var b = h('button', { class: 'b ' + (suspended ? 'p' : 's'), type: 'button' }, label);
        b.addEventListener('click', async function () {
          if (!suspended && !nt.value.trim()) { m.className = 'err'; m.textContent = 'Please write a reason first. The person will see it.'; return; }
          if (!window.confirm(label + ' — ' + (p.full_name || p.email) + '? The person will be notified.')) return;
          b.disabled = true; m.textContent = '';
          try { await rpc('admin_set_account_status', { p_user: p.id, p_status: to, p_note: nt.value.trim() || null }); await refresh(); load(); }
          catch (e) { m.className = 'err'; m.textContent = e.message; b.disabled = false; }
        });
        s3.append(nt, h('div', { class: 'row' }, b), m);
      }
      dr.append(s3);
    }
    load();
  })();
})();
