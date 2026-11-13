(function () {
  var VP = window.VP, h = VP.h, rpc = VP.rpc, sb = VP.sb, when = VP.when;
  function kb(n) { n = Number(n) || 0; return n >= 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1000)) + ' KB'; }
  (async function () {
    var L = await VPL.boot({ page: 'documents', title: 'Document management' }); if (!L) return;
    var main = L.main;
    if (!L.can('documents.review') && !L.can('documents.send') && !L.can('applications.view')) { main.append(h('div', { class: 'card' }, 'You do not have permission to view documents.')); return; }
    var canReview = L.can('documents.review'), canSend = L.can('documents.send');
    var st = { kind: 'uploads', status: '', q: '', page: 0, size: 25, total: 0 };
    var selK = h('select', { id: 'f-k', 'aria-label': 'Which documents' }, h('option', { value: 'uploads' }, 'Uploaded by customers'), h('option', { value: 'documents' }, 'Sent to customers'));
    var selS = h('select', { id: 'f-s', 'aria-label': 'Filter by status' });
    var inQ = h('input', { class: 'in', id: 'f-q', type: 'search', placeholder: 'File, order ref or customer email', 'aria-label': 'Search documents', style: 'min-width:240px' });
    var cards = h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;margin:0 0 18px' });
    var head = h('tr'), body = h('tbody'), info = h('span'), msg = h('div', { class: 'err', role: 'alert' });
    var prev = h('button', { class: 'b s', type: 'button', onclick: function () { st.page--; load(); } }, 'Previous');
    var next = h('button', { class: 'b s', type: 'button', onclick: function () { st.page++; load(); } }, 'Next');
    function setStatusOptions() {
      var opts = st.kind === 'uploads' ? [['', 'All statuses'], ['pending', 'Waiting for review'], ['accepted', 'Accepted'], ['rejected', 'Rejected']] : [['', 'All statuses'], ['delivered', 'Delivered'], ['withdrawn', 'Withdrawn'], ['draft', 'Draft']];
      selS.replaceChildren.apply(selS, opts.map(function (o) { return h('option', { value: o[0] }, o[1]); })); selS.value = st.status;
    }
    function apply() { st.kind = selK.value; st.status = selS.value; st.q = inQ.value.trim(); st.page = 0; load(); }
    selK.addEventListener('change', function () { st.kind = selK.value; st.status = ''; setStatusOptions(); st.page = 0; load(); });
    selS.addEventListener('change', apply); inQ.addEventListener('keydown', function (e) { if (e.key === 'Enter') apply(); });
    setStatusOptions();
    main.append(h('h1', {}, 'Document management'), h('p', { class: 'sub' }, 'Every file customers uploaded and every document sent to them, across all applications. To send a new document, open the application in Service Applications.'), cards,
      h('div', { class: 'bar' }, h('div', {}, h('label', { for: 'f-k' }, 'Show'), selK), h('div', {}, h('label', { for: 'f-s' }, 'Status'), selS), h('div', {}, h('label', { for: 'f-q' }, 'Search'), inQ), h('button', { class: 'b p', type: 'button', onclick: apply }, 'Search')),
      msg, h('div', { class: 'tw' }, h('table', { class: 't' }, h('thead', {}, head), body)), h('div', { class: 'pg' }, info, h('div', { style: 'display:flex;gap:8px' }, prev, next)));
    function stat(label, value, sub) { return h('div', { class: 'card', style: 'padding:14px 16px' }, h('div', { class: 'sub', style: 'margin:0 0 4px' }, label), h('div', { style: 'font:800 22px var(--d, inherit)' }, String(value)), sub ? h('div', { class: 'sub2' }, sub) : null); }
    function badge(s) { return h('span', { class: 'st ' + (s === 'accepted' || s === 'delivered' ? 'approved' : s === 'rejected' ? 'rejected' : s === 'pending' ? 'pending' : 'off') }, s === 'pending' ? 'waiting for review' : s); }
    async function view(bucket, path) {
      var w = window.open('about:blank', '_blank'); if (w) w.opener = null;
      var r = await sb.storage.from(bucket).createSignedUrl(path, 120);
      if (r.error || !r.data) { if (w) w.close(); throw new Error('Could not open the file.'); }
      if (w) w.location.href = r.data.signedUrl;
    }
    function act(btn, fn) { btn.addEventListener('click', async function () { btn.disabled = true; msg.textContent = ''; try { await fn(); } catch (e) { if (e.message) msg.textContent = e.message; } btn.disabled = false; }); return btn; }
    async function load() {
      msg.textContent = '';
      head.replaceChildren.apply(head, (st.kind === 'uploads' ? ['Document', 'Application', 'Customer', 'Status', 'Uploaded', 'Actions'] : ['Document', 'Application', 'Customer', 'Status', 'Sent', 'Opened', 'Actions']).map(function (c) { return h('th', {}, c); }));
      try {
        var r = await rpc('admin_list_documents', { p_kind: st.kind, p_status: st.status || null, p_search: st.q || null, p_limit: st.size, p_offset: st.page * st.size });
        var s = r.summary; st.total = r.total;
        cards.replaceChildren(stat('Waiting for review', s.uploads_pending, 'customer uploads'), stat('Customer uploads', s.uploads_total), stat('Sent to customers', s.documents_delivered, 'delivered'), stat('Not opened yet', s.documents_unopened, 'delivered documents'));
        body.replaceChildren();
        if (!r.rows.length) body.append(h('tr', {}, h('td', { colspan: 7, class: 'empty' }, (st.q || st.status) ? 'Nothing matches your search.' : (st.kind === 'uploads' ? 'No customer uploads yet.' : 'No documents have been sent yet.'))));
        r.rows.forEach(function (x) {
          var bucket = st.kind === 'uploads' ? 'customer-uploads' : 'delivered-documents';
          var vb = act(h('button', { class: 'b s', type: 'button' }, 'View'), function () { return view(bucket, x.storage_path); });
          var acts = h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, vb);
          if (st.kind === 'uploads' && canReview && x.status !== 'accepted') acts.append(act(h('button', { class: 'b s', type: 'button' }, 'Accept'), async function () { await rpc('admin_review_upload', { p_upload: x.id, p_status: 'accepted', p_note: null }); load(); }));
          if (st.kind === 'uploads' && canReview && x.status !== 'rejected') acts.append(act(h('button', { class: 'b s d', type: 'button' }, 'Reject'), async function () { var why = window.prompt('What is wrong with this document? The customer sees this reason.'); if (why == null) return; await rpc('admin_review_upload', { p_upload: x.id, p_status: 'rejected', p_note: why }); load(); }));
          if (st.kind === 'documents' && canSend && x.status !== 'draft') acts.append(act(h('button', { class: 'b s', type: 'button' }, x.status === 'delivered' ? 'Withdraw' : 'Deliver again'), async function () { if (x.status === 'delivered' && !window.confirm('Withdraw this document? The customer will no longer be able to open it.')) return; await rpc('admin_set_document_status', { p_doc: x.id, p_status: x.status === 'delivered' ? 'withdrawn' : 'delivered' }); load(); }));
          var doc = h('td', {}, h('b', {}, (st.kind === 'uploads' ? x.label : x.title) || x.file_name), h('div', { class: 'sub2' }, x.file_name + ' · ' + kb(x.size_bytes)), x.review_note ? h('div', { class: 'sub2' }, 'Note: ' + x.review_note) : null, x.category ? h('div', { class: 'sub2' }, String(x.category).replace(/_/g, ' ')) : null);
          var cells = [doc, h('td', {}, x.item_reference, h('div', { class: 'sub2' }, x.service_name || '')), h('td', {}, x.customer_email || '—'), h('td', {}, badge(x.status))];
          if (st.kind === 'uploads') cells.push(h('td', {}, when(x.created_at)));
          else cells.push(h('td', {}, x.delivered_at ? when(x.delivered_at) : '—'), h('td', {}, x.access_count ? x.access_count + (x.access_count === 1 ? ' time' : ' times') + (x.last_accessed_at ? ', last ' + when(x.last_accessed_at) : '') : 'Not opened'));
          cells.push(h('td', {}, acts)); body.append(h('tr', {}, cells));
        });
        var from = st.total ? st.page * st.size + 1 : 0, to = Math.min(st.total, (st.page + 1) * st.size);
        info.textContent = st.total ? 'Showing ' + from + ' to ' + to + ' of ' + st.total : '0 documents';
        prev.disabled = st.page === 0; next.disabled = to >= st.total;
      } catch (e) { msg.textContent = e.message || 'Could not load documents.'; }
    }
    load();
  })();
})();
