(function () {
  var VP = window.VP, h = VP.h, rpc = VP.rpc, when = VP.when;
  function stars(n) { n = Number(n) || 0; return '★'.repeat(n) + '☆'.repeat(5 - n); }
  (async function () {
    var L = await VPL.boot({ page: 'reviews', title: 'Reviews' }); if (!L) return;
    var main = L.main;
    if (!L.can('reviews.moderate')) { main.append(h('div', { class: 'card' }, 'You do not have permission to moderate reviews.')); return; }
    var st = { status: 'pending' }, statuses = [], list = h('div'), msg = h('div', { class: 'err', role: 'alert' }), selS = h('select', { id: 'f-s', 'aria-label': 'Filter by status' });
    selS.addEventListener('change', function () { st.status = selS.value; load(); });
    main.append(h('h1', {}, 'Reviews'), h('p', { class: 'sub' }, 'New reviews wait here. Only approved reviews appear on the website, with the customer’s name, service, stars and comment. You can feature up to three approved reviews on the home page.'),
      h('div', { class: 'bar' }, h('div', {}, h('label', { for: 'f-s' }, 'Show'), selS)), msg, list);
    function label(s) { return s === 'pending' ? 'Waiting for review' : String(s).replace(/_/g, ' '); }
    function badge(s) { return h('span', { class: 'st ' + (s === 'approved' ? 'approved' : s === 'pending' ? 'pending' : 'rejected') }, label(s)); }
    function negative() { var c = ['rejected', 'hidden', 'declined']; for (var i = 0; i < c.length; i++) if (statuses.indexOf(c[i]) >= 0) return c[i]; return statuses.filter(function (x) { return x !== 'approved' && x !== 'pending'; })[0] || null; }
    async function act(btn, fn) { btn.disabled = true; msg.textContent = ''; try { await fn(); await load(); } catch (e) { msg.textContent = e.message || 'Something went wrong.'; btn.disabled = false; } }
    async function load() {
      msg.textContent = '';
      try {
        var r = await rpc('admin_list_reviews', { p_status: st.status || null }); statuses = r.statuses || [];
        if (!selS.options.length) { selS.append(h('option', { value: '' }, 'All reviews')); statuses.forEach(function (s) { selS.append(h('option', { value: s }, label(s))); }); selS.value = st.status; }
        list.replaceChildren();
        if (!r.rows.length) list.append(h('div', { class: 'card' }, h('p', { class: 'sub', style: 'margin:0' }, st.status === 'pending' ? 'No reviews are waiting. New ones appear here after a customer submits them.' : 'No reviews match.')));
        r.rows.forEach(function (x) {
          var neg = negative(), acts = h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:10px' });
          if (x.status !== 'approved') { var ap = h('button', { class: 'b p', type: 'button' }, 'Approve'); ap.addEventListener('click', function () { act(ap, function () { return rpc('admin_moderate_review', { p_id: x.id, p_status: 'approved', p_featured: false, p_note: null }); }); }); acts.append(ap); }
          if (x.status === 'approved') { var ft = h('button', { class: 'b s', type: 'button' }, x.featured ? 'Remove from home page' : 'Feature on home page'); ft.addEventListener('click', function () { act(ft, function () { return rpc('admin_moderate_review', { p_id: x.id, p_status: 'approved', p_featured: !x.featured, p_note: null }); }); }); acts.append(ft); }
          if (neg && x.status !== neg) { var rj = h('button', { class: 'b s d', type: 'button' }, x.status === 'approved' ? 'Hide' : 'Reject'); rj.addEventListener('click', function () { var why = window.prompt('Optional note for your records (the customer does not see it):', x.moderation_note || ''); if (why === null) return; act(rj, function () { return rpc('admin_moderate_review', { p_id: x.id, p_status: neg, p_featured: false, p_note: why }); }); }); acts.append(rj); }
          list.append(h('div', { class: 'card', style: 'margin:0 0 12px' }, h('div', { style: 'display:flex;gap:10px;align-items:center;flex-wrap:wrap' }, h('b', {}, x.display_name), h('span', { 'aria-label': x.rating + ' out of 5 stars', style: 'color:#e5a100' }, stars(x.rating)), badge(x.status), x.featured ? h('span', { class: 'badge' }, 'Featured') : null),
            h('div', { class: 'sub2' }, (x.service_name || '') + ' · ' + (x.item_reference || '') + ' · ' + (x.customer_email || '')), h('p', { style: 'margin:10px 0 0;white-space:pre-line;overflow-wrap:anywhere' }, x.body), h('div', { class: 'm' }, when(x.created_at) + (x.moderation_note ? ' · Note: ' + x.moderation_note : '')), acts));
        });
      } catch (e) { msg.textContent = e.message || 'Could not load reviews.'; }
    }
    load();
  })();
})();
