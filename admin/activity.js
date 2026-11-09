(function () {
  var VP = window.VP, h = VP.h, rpc = VP.rpc, when = VP.when;
  (async function () {
    var L = await VPL.boot({ page: 'activity', title: 'Activity monitoring' }); if (!L) return;
    var main = L.main;
    if (!L.can('audit.view')) { main.append(h('div', { class: 'card' }, 'You do not have permission to view the activity log.')); return; }
    var st = { q: '', entity: '', from: '', to: '', page: 0, size: 50, total: 0 }, filled = false;
    var selE = h('select', { id: 'f-e', 'aria-label': 'Filter by record type' }, h('option', { value: '' }, 'All record types'));
    var inQ = h('input', { class: 'in', id: 'f-q', type: 'search', placeholder: 'Action, reference or description', 'aria-label': 'Search activity', style: 'min-width:240px' });
    var inF = h('input', { class: 'in', id: 'f-f', type: 'date', 'aria-label': 'From date' }), inT = h('input', { class: 'in', id: 'f-t', type: 'date', 'aria-label': 'To date' });
    var body = h('tbody'), info = h('span'), msg = h('div', { class: 'err', role: 'alert' });
    var prev = h('button', { class: 'b s', type: 'button', onclick: function () { st.page--; load(); } }, 'Previous');
    var next = h('button', { class: 'b s', type: 'button', onclick: function () { st.page++; load(); } }, 'Next');
    function apply() { st.q = inQ.value.trim(); st.entity = selE.value; st.from = inF.value; st.to = inT.value; st.page = 0; load(); }
    selE.addEventListener('change', apply); inQ.addEventListener('keydown', function (e) { if (e.key === 'Enter') apply(); });
    main.append(h('h1', {}, 'Activity monitoring'), h('p', { class: 'sub' }, 'A read-only record of important actions taken on the platform. Entries cannot be edited or deleted. Click a row for details.'),
      h('div', { class: 'bar' }, h('div', {}, h('label', { for: 'f-e' }, 'Record type'), selE), h('div', {}, h('label', { for: 'f-q' }, 'Search'), inQ), h('div', {}, h('label', { for: 'f-f' }, 'From'), inF), h('div', {}, h('label', { for: 'f-t' }, 'To'), inT), h('button', { class: 'b p', type: 'button', onclick: apply }, 'Search')),
      msg, h('div', { class: 'tw' }, h('table', { class: 't' }, h('thead', {}, h('tr', {}, ['When', 'Who', 'Action', 'Record', 'Details'].map(function (c) { return h('th', {}, c); }))), body)),
      h('div', { class: 'pg' }, info, h('div', { style: 'display:flex;gap:8px' }, prev, next)));
    function pretty(m) { try { return JSON.stringify(m, null, 2); } catch (_) { return ''; } }
    async function load() {
      msg.textContent = '';
      try {
        var r = await rpc('admin_list_activity', { p_search: st.q || null, p_entity: st.entity || null, p_from: st.from || null, p_to: st.to || null, p_limit: st.size, p_offset: st.page * st.size });
        if (!filled) { r.entities.forEach(function (e) { selE.append(h('option', { value: e }, String(e).replace(/_/g, ' '))); }); filled = true; }
        st.total = r.total; body.replaceChildren();
        if (!r.rows.length) body.append(h('tr', {}, h('td', { colspan: 5, class: 'empty' }, 'No activity matches your search.')));
        r.rows.forEach(function (x) {
          var hasMeta = x.meta && Object.keys(x.meta).length, det = h('tr', { hidden: true }, h('td', { colspan: 5 }, h('pre', { style: 'margin:0;white-space:pre-wrap;overflow-wrap:anywhere;font-size:12.5px' }, hasMeta ? pretty(x.meta) : 'No extra details.')));
          var tr = h('tr', { tabindex: 0, role: 'button', 'aria-expanded': 'false', onclick: toggle, onkeydown: function (e) { if (e.key === 'Enter') toggle(); } },
            h('td', {}, when(x.at)), h('td', {}, x.actor || 'System', h('div', { class: 'sub2' }, String(x.actor_role || '').replace('_', ' '))), h('td', {}, String(x.action || '')),
            h('td', {}, String(x.entity_type || '').replace(/_/g, ' '), x.reference ? h('div', { class: 'sub2' }, x.reference) : null), h('td', {}, x.description || '—'));
          function toggle() { det.hidden = !det.hidden; tr.setAttribute('aria-expanded', String(!det.hidden)); }
          body.append(tr, det);
        });
        var from = st.total ? st.page * st.size + 1 : 0, to = Math.min(st.total, (st.page + 1) * st.size);
        info.textContent = st.total ? 'Showing ' + from + ' to ' + to + ' of ' + st.total : '0 entries';
        prev.disabled = st.page === 0; next.disabled = to >= st.total;
      } catch (e) { msg.textContent = e.message; }
    }
    load();
  })();
})();
