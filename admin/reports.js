(function () {
  var VP = window.VP, h = VP.h, rpc = VP.rpc, money = VP.money;
  var OS = { pending: 'Pending', under_review: 'Under review', processing: 'Processing', awaiting_customer_info: 'Needs customer information', approved: 'Approved', completed: 'Completed', rejected: 'Rejected' };
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function range(key) {
    var t = new Date(), y = t.getFullYear(), m = t.getMonth();
    if (key === '7') return [addDays(t, -6), t]; if (key === '30') return [addDays(t, -29), t]; if (key === '90') return [addDays(t, -89), t];
    if (key === 'month') return [new Date(y, m, 1), t]; if (key === 'lastmonth') return [new Date(y, m - 1, 1), new Date(y, m, 0)]; if (key === 'year') return [new Date(y, 0, 1), t];
    return [addDays(t, -29), t];
  }
  function esc(t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function bars(points, color, fmt, label) {
    if (!points.length) return '<p class="sub" style="margin:0">No data in this period.</p>';
    var W = 640, H = 170, pl = 8, pr = 8, pt = 10, pb = 26, max = Math.max.apply(null, points.map(function (p) { return Number(p.n) || 0; })) || 1, bw = (W - pl - pr) / points.length, out = '';
    points.forEach(function (p, i) {
      var v = Number(p.n) || 0, bh = Math.max(1, (H - pt - pb) * v / max), x = pl + i * bw + bw * 0.12, w = Math.max(2, bw * 0.76);
      out += '<rect x="' + x.toFixed(1) + '" y="' + (H - pb - bh).toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="2" fill="' + color + '"><title>' + esc(p.d + ': ' + fmt(v)) + '</title></rect>';
    });
    var step = Math.max(1, Math.ceil(points.length / 6));
    points.forEach(function (p, i) { if (i % step === 0) out += '<text x="' + (pl + i * bw + bw / 2).toFixed(1) + '" y="' + (H - 8) + '" font-size="11" text-anchor="middle" fill="#6b6a62">' + esc(p.d.slice(5)) + '</text>'; });
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(label) + '" style="width:100%;height:auto;max-height:220px">' + out + '</svg><div class="sub2">Highest: ' + esc(fmt(max)) + '</div>';
  }
  function csvCell(v) { v = v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }
  (async function () {
    var L = await VPL.boot({ page: 'reports', title: 'Reports' }); if (!L) return;
    var main = L.main;
    if (!L.can('reports.view')) { main.append(h('div', { class: 'card' }, 'You do not have permission to view reports.')); return; }
    var sel = h('select', { id: 'r-range', 'aria-label': 'Period' }, [['30', 'Last 30 days'], ['7', 'Last 7 days'], ['90', 'Last 90 days'], ['month', 'This month'], ['lastmonth', 'Last month'], ['year', 'This year'], ['custom', 'Custom dates']].map(function (o) { return h('option', { value: o[0] }, o[1]); }));
    var f = h('input', { class: 'in', id: 'r-from', type: 'date', 'aria-label': 'From date' }), t = h('input', { class: 'in', id: 'r-to', type: 'date', 'aria-label': 'To date' });
    var msg = h('div', { class: 'err', role: 'alert' }), cards = h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;margin:0 0 18px' }), charts = h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px;margin:0 0 18px' });
    var top = h('div', { class: 'card' }), stat = h('div', { class: 'card' }), exp = h('button', { class: 'b s', type: 'button' }, 'Download orders as CSV'), cur = null;
    function setDates(a, b) { f.value = iso(a); t.value = iso(b); }
    var r0 = range('30'); setDates(r0[0], r0[1]);
    sel.addEventListener('change', function () { if (sel.value !== 'custom') { var r = range(sel.value); setDates(r[0], r[1]); load(); } });
    f.addEventListener('change', function () { sel.value = 'custom'; }); t.addEventListener('change', function () { sel.value = 'custom'; });
    main.append(h('h1', {}, 'Reports'), h('p', { class: 'sub' }, 'Orders, revenue and growth for the period you choose. Revenue counts payments marked paid, by the day they were paid. Test-mode payments are included until live mode is on.'),
      h('div', { class: 'bar' }, h('div', {}, h('label', { for: 'r-range' }, 'Period'), sel), h('div', {}, h('label', { for: 'r-from' }, 'From'), f), h('div', {}, h('label', { for: 'r-to' }, 'To'), t), h('button', { class: 'b p', type: 'button', onclick: load }, 'Show report'), exp),
      msg, cards, charts, h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px' }, top, stat));
    function sc(label, value, sub) { return h('div', { class: 'card', style: 'padding:14px 16px' }, h('div', { class: 'sub', style: 'margin:0 0 4px' }, label), h('div', { style: 'font:800 22px var(--d, inherit)' }, String(value)), sub ? h('div', { class: 'sub2' }, sub) : null); }
    function ch(title, html) { var c = h('div', { class: 'card' }, h('h3', { style: 'margin:0 0 8px' }, title)), d = h('div'); d.innerHTML = html; c.append(d); return c; }
    async function load() {
      msg.textContent = '';
      var a = f.value, b = t.value; if (!a || !b) { msg.textContent = 'Choose both dates.'; return; }
      var days = (new Date(b) - new Date(a)) / 86400000 + 1, grp = days > 62 ? 'month' : 'day';
      try {
        var r = await rpc('admin_report', { p_from: a, p_to: b, p_group: grp }), x = r.totals; cur = { from: a, to: b };
        cards.replaceChildren(sc('Revenue', money(x.revenue), x.paid_payments + ' paid payment' + (x.paid_payments === 1 ? '' : 's')), sc('Orders', x.orders, x.agent_orders + ' from agents'), sc('Services ordered', x.services_ordered, x.completed_services + ' completed'),
          sc('Awaiting payment', money(x.unpaid_value), 'orders placed in this period'), sc('New accounts', x.new_customers, x.agent_applications + ' agent application' + (x.agent_applications === 1 ? '' : 's')));
        charts.replaceChildren(ch('Orders per ' + grp, bars(r.orders_series, '#2196f3', function (v) { return v + ' order' + (v === 1 ? '' : 's'); }, 'Orders per ' + grp)), ch('Revenue per ' + grp, bars(r.revenue_series, '#1b7a43', function (v) { return money(v); }, 'Revenue per ' + grp)));
        top.replaceChildren(h('h3', { style: 'margin:0 0 8px' }, 'Most ordered services'));
        if (!r.top_services.length) top.append(h('p', { class: 'sub', style: 'margin:0' }, 'No orders in this period.'));
        r.top_services.forEach(function (s) { top.append(h('div', { class: 'li' }, h('b', {}, s.name), ' · ' + s.n + ' ordered', h('div', { class: 'm' }, money(s.value) + ' value of confirmed prices'))); });
        stat.replaceChildren(h('h3', { style: 'margin:0 0 8px' }, 'Service progress'));
        if (!r.status.length) stat.append(h('p', { class: 'sub', style: 'margin:0' }, 'No services in this period.'));
        r.status.forEach(function (s) { stat.append(h('div', { class: 'li' }, (OS[s.s] || String(s.s).replace(/_/g, ' ')) + ': ', h('b', {}, String(s.n)))); });
      } catch (e) { msg.textContent = e.message || 'Could not load the report.'; }
    }
    exp.addEventListener('click', async function () {
      if (!cur) { await load(); if (!cur) return; }
      exp.disabled = true; msg.textContent = '';
      try {
        var rows = await rpc('admin_report_orders', { p_from: cur.from, p_to: cur.to });
        var head = ['Order', 'Date', 'Customer', 'Account type', 'Services', 'Total (NGN)', 'Payment'], lines = [head.map(csvCell).join(',')];
        rows.forEach(function (o) { lines.push([o.reference, String(o.created_at).slice(0, 19).replace('T', ' '), o.customer_email, o.account_type, o.services, o.total_charged, o.payment_status].map(csvCell).join(',')); });
        var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }), url = URL.createObjectURL(blob), a = document.createElement('a');
        a.href = url; a.download = 'veripoint-orders-' + cur.from + '-to-' + cur.to + '.csv'; document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      } catch (e) { msg.textContent = e.message || 'Could not export.'; }
      exp.disabled = false;
    });
    load();
  })();
})();
