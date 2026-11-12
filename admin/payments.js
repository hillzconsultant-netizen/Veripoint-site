(function () {
  var VP = window.VP, h = VP.h, rpc = VP.rpc, when = VP.when, money = VP.money;
  (async function () {
    var L = await VPL.boot({ page: 'payments', title: 'Payments & Finance' }); if (!L) return;
    var main = L.main;
    if (!L.can('finance.view')) { main.append(h('div', { class: 'card' }, 'You do not have permission to view payments.')); return; }
    var st = { status: '', q: '', page: 0, size: 25, total: 0 };
    var selS = h('select', { id: 'f-s', 'aria-label': 'Filter by payment status' }, [['', 'All statuses'], ['paid', 'Paid'], ['pending', 'Pending'], ['failed', 'Failed'], ['refunded', 'Refunded']].map(function (o) { return h('option', { value: o[0] }, o[1]); }));
    var inQ = h('input', { class: 'in', id: 'f-q', type: 'search', placeholder: 'Payment ref, order ref or email', 'aria-label': 'Search payments', style: 'min-width:240px' });
    var cards = h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;margin:0 0 18px' });
    var body = h('tbody'), info = h('span'), msg = h('div', { class: 'err', role: 'alert' });
    var prev = h('button', { class: 'b s', type: 'button', onclick: function () { st.page--; load(); } }, 'Previous');
    var next = h('button', { class: 'b s', type: 'button', onclick: function () { st.page++; load(); } }, 'Next');
    function apply() { st.status = selS.value; st.q = inQ.value.trim(); st.page = 0; load(); }
    selS.addEventListener('change', apply); inQ.addEventListener('keydown', function (e) { if (e.key === 'Enter') apply(); });
    main.append(h('h1', {}, 'Payments & Finance'), h('p', { class: 'sub' }, 'Payments made through Paystack. Amounts are in naira. Test-mode payments appear here too until live mode is switched on.'), cards,
      h('div', { class: 'bar' }, h('div', {}, h('label', { for: 'f-s' }, 'Status'), selS), h('div', {}, h('label', { for: 'f-q' }, 'Search'), inQ), h('button', { class: 'b p', type: 'button', onclick: apply }, 'Search')),
      msg, h('div', { class: 'tw' }, h('table', { class: 't' }, h('thead', {}, h('tr', {}, ['Payment', 'Order', 'Customer', 'Amount', 'Status', 'Method', 'Paid'].map(function (c) { return h('th', {}, c); }))), body)),
      h('div', { class: 'pg' }, info, h('div', { style: 'display:flex;gap:8px' }, prev, next)));
    function stat(label, value, sub) { return h('div', { class: 'card', style: 'padding:14px 16px' }, h('div', { class: 'sub', style: 'margin:0 0 4px' }, label), h('div', { style: 'font:800 22px var(--d, inherit)' }, value), sub ? h('div', { class: 'sub2' }, sub) : null); }
    function badge(s) { return h('span', { class: 'st ' + (s === 'paid' ? 'approved' : s === 'failed' ? 'rejected' : s === 'pending' ? 'pending' : 'off') }, s); }
    async function load() {
      msg.textContent = '';
      try {
        var r = await rpc('admin_list_payments', { p_status: st.status || null, p_search: st.q || null, p_limit: st.size, p_offset: st.page * st.size });
        var s = r.summary; st.total = r.total;
        cards.replaceChildren(stat('Paid in total', money(s.paid_total), s.paid_count + ' payment' + (s.paid_count === 1 ? '' : 's')), stat('Paid this month', money(s.paid_this_month)),
          stat('Awaiting payment', money(s.unpaid_orders_total), s.unpaid_orders + ' application' + (s.unpaid_orders === 1 ? '' : 's')), stat('Pending / failed', s.pending_count + ' / ' + s.failed_count, 'payment attempts'));
        body.replaceChildren();
        if (!r.rows.length) body.append(h('tr', {}, h('td', { colspan: 7, class: 'empty' }, (st.q || st.status) ? 'No payments match your search.' : 'No payments yet. They appear here when customers pay.')));
        r.rows.forEach(function (x) {
          body.append(h('tr', {}, h('td', {}, h('b', {}, x.reference), h('div', { class: 'sub2' }, when(x.created_at))), h('td', {}, x.order_reference, x.account_type === 'agent' ? h('div', { class: 'sub2' }, 'Agent order') : null),
            h('td', {}, x.customer_email || '—'), h('td', {}, money(x.amount)), h('td', {}, badge(x.status)), h('td', {}, x.channel || '—'), h('td', {}, x.paid_at ? when(x.paid_at) : '—')));
        });
        var from = st.total ? st.page * st.size + 1 : 0, to = Math.min(st.total, (st.page + 1) * st.size);
        info.textContent = st.total ? 'Showing ' + from + ' to ' + to + ' of ' + st.total : '0 payments';
        prev.disabled = st.page === 0; next.disabled = to >= st.total;
      } catch (e) { msg.textContent = e.message || 'Could not load payments.'; }
    }
    load();
  })();
})();
