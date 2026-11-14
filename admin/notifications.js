(function () {
  var VP = window.VP, h = VP.h, sb = VP.sb, when = VP.when;
  var KIND = { new_order: 'New order', customer_upload: 'Documents uploaded', document_uploaded: 'Corrected document', new_customer: 'New customer', agent_application: 'Agent application' };
  var LINK = { review: '/admin/reviews', payment: '/admin/payments', order_item: '/admin/applications', order: '/admin/applications', agent_application: '/admin/agents', profile: '/admin/customers', customer: '/admin/customers' };
  (async function () {
    var L = await VPL.boot({ page: 'notifications', title: 'Notifications' }); if (!L) return;
    var main = L.main, me = (await sb.auth.getSession()).data.session.user.id, list = h('div', { class: 'card' }), msg = h('div', { class: 'err', role: 'alert' }), info = h('p', { class: 'sub' });
    var markAll = h('button', { class: 'b s', type: 'button' }, 'Mark all as read');
    main.append(h('h1', {}, 'Notifications'), h('p', { class: 'sub' }, 'New orders, customers and uploaded documents. Click an item to open the related screen.'), info, h('div', { style: 'margin:0 0 12px' }, markAll), msg, list);
    var rows = [], unread = [];
    async function load() {
      msg.textContent = '';
      try {
        var n = await sb.from('admin_notifications').select('id,kind,title,body,ref_type,ref_id,created_at').order('created_at', { ascending: false }).limit(100);
        var r = await sb.from('admin_notification_reads').select('notification_id');
        if (n.error) throw n.error; if (r.error) throw r.error;
        var seen = {}; (r.data || []).forEach(function (x) { seen[x.notification_id] = 1; });
        rows = n.data || []; unread = rows.filter(function (x) { return !seen[x.id]; }).map(function (x) { return x.id; });
        info.textContent = unread.length ? unread.length + ' unread' : 'You are all caught up.';
        markAll.disabled = !unread.length;
        list.replaceChildren();
        if (!rows.length) list.append(h('p', { class: 'sub', style: 'margin:0' }, 'No notifications yet. They appear here when customers place orders or upload documents.'));
        rows.forEach(function (x) {
          var isNew = !seen[x.id], href = LINK[x.ref_type] || null;
          var body = [h('div', {}, isNew ? h('span', { 'aria-label': 'Unread', style: 'display:inline-block;width:8px;height:8px;border-radius:50%;background:#2196f3;margin-right:8px' }) : null, h('b', {}, x.title || KIND[x.kind] || 'Update'), ' ', h('span', { class: 'badge' }, KIND[x.kind] || String(x.kind || '').replace(/_/g, ' '))),
            x.body ? h('div', { class: 'sub', style: 'margin:4px 0 0;white-space:pre-line;overflow-wrap:anywhere' }, x.body) : null, h('div', { class: 'm' }, when(x.created_at))];
          list.append(href ? h('a', { class: 'li', href: href, style: 'display:block;text-decoration:none;color:inherit', onclick: function () { markOne(x.id, isNew); } }, body) : h('div', { class: 'li' }, body));
        });
      } catch (e) { msg.textContent = e.message || 'Could not load notifications.'; }
    }
    async function markOne(id, isNew) { if (!isNew) return; try { await sb.from('admin_notification_reads').insert({ notification_id: id, admin_id: me }); } catch (_) {} }
    markAll.addEventListener('click', async function () {
      markAll.disabled = true; msg.textContent = '';
      var res = await sb.from('admin_notification_reads').insert(unread.map(function (id) { return { notification_id: id, admin_id: me }; }));
      if (res.error) { msg.textContent = 'Could not mark them as read. Please try again.'; markAll.disabled = false; return; }
      load();
    });
    load();
  })();
})();
