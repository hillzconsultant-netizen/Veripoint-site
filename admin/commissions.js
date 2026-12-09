(function () {
  var VP = window.VP, h = VP.h, rpc = VP.rpc, money = VP.money, when = VP.when;
  var STATUS = [['pending', 'Waiting to be paid'], ['paid', 'Paid'], ['cancelled', 'Cancelled'], ['review', 'Under review']];
  var SL = {}; STATUS.forEach(function (s) { SL[s[0]] = s[1]; });
  var COL = { paid: 'background:#d9f2e3;color:#1b7a43', pending: 'background:#fff1d6;color:#8a5a00', cancelled: 'background:#eceff3;color:#46515f', review: 'background:#fde4e1;color:#a3261b' };
  var pill = function (s) { return h('span', { class: 'st', style: (COL[s] || COL.cancelled) + ';padding:2px 10px;border-radius:999px;font-size:12px;font-weight:600;white-space:nowrap' }, SL[s] || String(s)); };

  (async function () {
    var L = await VPL.boot({ page: 'commissions', title: 'Referral commissions' }); if (!L) return;
    var main = L.main;
    if (!L.can('agents.review')) { main.append(h('div', { class: 'card' }, 'You do not have permission to see referral commissions.')); return; }

    var sel = h('select', { id: 'f-status', 'aria-label': 'Filter by status' }, h('option', { value: '' }, 'All statuses'), STATUS.map(function (s) { return h('option', { value: s[0] }, s[1]); }));
    var body = h('tbody'), msg = h('div', { class: 'err', role: 'alert' }), counts = h('p', { class: 'sub' }), owed = h('p', { style: 'margin:0 0 12px;font-weight:600' });
    sel.addEventListener('change', function () { load(); });
    main.append(h('h1', {}, 'Referral commissions'),
      h('p', { class: 'sub' }, 'A commission is earned when a referred customer\u2019s first order is paid. Send it by bank transfer within 7 days, then press Mark as paid. The referrer is told in their notifications.'),
      counts, owed,
      h('div', { class: 'bar' }, h('div', {}, h('label', { for: 'f-status' }, 'Status'), sel), h('button', { class: 'b p', type: 'button', onclick: function () { load(); } }, 'Refresh')),
      msg,
      h('div', { class: 'tw' }, h('table', { class: 't' }, h('thead', {}, h('tr', {}, ['Earned', 'Referrer', 'Referred customer', 'Order', 'Amount', 'Status', 'Bank details', ''].map(function (c) { return h('th', {}, c); }))), body)),
      h('p', { class: 'sub', style: 'margin-top:12px' }, 'The latest 200 commissions are shown.'));

    function bankCell(x) {
      if (!x.account_number) return h('td', {}, h('span', { class: 'sub2' }, 'Not added yet'));
      var cp = h('button', { class: 'b s', type: 'button', style: 'margin-top:6px' }, 'Copy number');
      cp.addEventListener('click', function () {
        var done = function () { cp.textContent = 'Copied'; setTimeout(function () { cp.textContent = 'Copy number'; }, 1500); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(x.account_number).then(done, function () {}); else window.prompt('Account number', x.account_number);
      });
      return h('td', {}, h('b', {}, x.bank_name || '\u2014'), h('div', {}, x.account_name || '\u2014'), h('div', { style: 'font-variant-numeric:tabular-nums;letter-spacing:.03em' }, x.account_number), cp);
    }

    function actionCell(x) {
      if (x.status === 'paid') return h('td', {}, h('span', { class: 'sub2' }, x.paid_at ? 'Paid ' + when(x.paid_at) : 'Paid'));
      if (x.status === 'review') return h('td', {}, h('span', { class: 'sub2' }, 'The order was refunded after this was paid. Check before doing anything.'));
      if (x.status !== 'pending') return h('td', {});
      var b = h('button', { class: 'b p', type: 'button' }, 'Mark as paid'), em = h('div', { role: 'alert' });
      if (!x.account_number) { b.disabled = true; em.className = 'sub2'; em.textContent = 'Waiting for the referrer\u2019s bank details.'; }
      b.addEventListener('click', async function () {
        if (!window.confirm('Have you sent ' + money(x.amount) + ' to ' + x.account_name + ' (' + x.bank_name + ', ' + x.account_number + ')? The referrer will be notified.')) return;
        b.disabled = true; em.className = ''; em.textContent = '';
        try { await rpc('admin_mark_commission_paid', { p_id: x.id }); await load(); }
        catch (e) { em.className = 'err'; em.textContent = e.message; b.disabled = false; }
      });
      return h('td', {}, b, em);
    }

    async function load() {
      msg.textContent = '';
      try {
        var r = await rpc('admin_list_commissions', { p_status: sel.value || null });
        var c = r.counts || {}, rows = r.rows || [];
        body.replaceChildren();
        counts.textContent = STATUS.map(function (s) { return SL[s[0]] + ': ' + (c[s[0]] || 0); }).join(' \u00B7 ');
        var sum = rows.filter(function (x) { return x.status === 'pending'; }).reduce(function (a, x) { return a + Number(x.amount || 0); }, 0);
        owed.textContent = sum ? 'Waiting to be paid in this list: ' + money(sum) : '';
        if (!rows.length) body.append(h('tr', {}, h('td', { colspan: 8, class: 'empty' }, sel.value ? 'No commissions with this status.' : 'No referral commissions yet. They appear here when a referred customer\u2019s first order is paid.')));
        rows.forEach(function (x) {
          body.append(h('tr', {},
            h('td', {}, when(x.created_at)),
            h('td', {}, x.referrer_name || '\u2014', h('div', { class: 'sub2' }, x.referrer_email || '')),
            h('td', {}, x.referred_name || '\u2014', h('div', { class: 'sub2' }, x.referred_email || '')),
            h('td', {}, x.order_reference || '\u2014', h('div', { class: 'sub2' }, 'Paid order: ' + money(x.base_amount))),
            h('td', {}, h('b', {}, money(x.amount))),
            h('td', {}, pill(x.status)),
            bankCell(x), actionCell(x)));
        });
      } catch (e) { msg.textContent = e.message; }
    }
    load();
  })();
})();
