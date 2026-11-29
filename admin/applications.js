(function () {
  var VP = window.VP, h = VP.h, rpc = VP.rpc, sb = VP.sb, money = VP.money, when = VP.when;
  var STATUS = [['pending', 'Pending'], ['under_review', 'Under review'], ['processing', 'Processing'], ['awaiting_customer_info', 'Awaiting customer information'], ['approved', 'Approved'], ['completed', 'Completed'], ['rejected', 'Rejected']];
  var SL = {}; STATUS.forEach(function (s) { SL[s[0]] = s[1]; });
  var CATS = [['cac_certificate', 'CAC certificate'], ['registration_document', 'Registration document'], ['acknowledgement_letter', 'Acknowledgement letter'], ['scuml_certificate', 'SCUML certificate'], ['pencom_document', 'PenCom document'], ['nsitf_document', 'NSITF document'], ['itf_document', 'ITF document'], ['bpp_document', 'BPP document'], ['trademark_document', 'Trademark document'], ['other', 'Other approved document']];
  var CL = {}; CATS.forEach(function (c) { CL[c[0]] = c[1]; });
  var OKTYPES = ['application/pdf', 'image/jpeg', 'image/png'], MAXB = 26214400;
  var badge = function (s, label) { return h('span', { class: 'st ' + s }, label || SL[s] || String(s).replace(/_/g, ' ')); };
  var PAYL = { unpaid: 'Unpaid', pending: 'Payment started', paid: 'Paid', refunded: 'Refunded' }, PAYC = { paid: 'background:#d9f2e3;color:#1b7a43', refunded: 'background:#eceff3;color:#46515f' };
  var payBadge = function (s) { return h('span', { class: 'st', style: (PAYC[s] || 'background:#fff1d6;color:#8a5a00') + ';padding:2px 10px;border-radius:999px;font-size:12px;font-weight:600;white-space:nowrap' }, PAYL[s] || String(s).replace(/_/g, ' ')); };
  var size = function (n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; };
  var pretty = function (v) {
    if (v == null || v === '') return '—';
    if (typeof v === 'boolean') return v ? 'Yes' : 'No';
    if (Array.isArray(v)) return v.every(function (x) { return x == null || typeof x !== 'object'; }) ? v.join(', ') : v.map(function (x) { return pretty(x); }).join('\n\n');
    if (typeof v === 'object') return Object.keys(v).map(function (k) { var x = v[k]; return k + ': ' + (x != null && typeof x === 'object' ? pretty(x).replace(/\n+/g, '; ') : (x === '' || x == null ? '—' : String(x))); }).join('\n');
    return String(v);
  };

  (async function () {
    var L = await VPL.boot({ page: 'applications', title: 'Service applications' }); if (!L) return;
    var can = L.can, main = L.main;
    if (!can('applications.view')) { main.append(h('div', { class: 'card' }, 'You do not have permission to view applications.')); return; }
    var st = { status: '', pay: '', q: '', page: 0, size: 25, total: 0 }, staff = [];
    try { staff = await rpc('admin_staff_list'); } catch (_) {}

    var selStatus = h('select', { id: 'f-status', 'aria-label': 'Filter by status' }, h('option', { value: '' }, 'All statuses'), STATUS.map(function (s) { return h('option', { value: s[0] }, s[1]); }));
    var selPay = h('select', { id: 'f-pay', 'aria-label': 'Filter by payment' }, h('option', { value: '' }, 'All payments'), Object.keys(PAYL).map(function (k) { return h('option', { value: k }, PAYL[k]); }));
    var inQ = h('input', { class: 'in', id: 'f-q', type: 'search', placeholder: 'Reference, customer, email or service', 'aria-label': 'Search applications', style: 'min-width:260px' });
    var body = h('tbody'), info = h('span'), msg = h('div', { class: 'err', role: 'alert' });
    var prev = h('button', { class: 'b s', type: 'button', onclick: function () { st.page--; load(); } }, 'Previous');
    var next = h('button', { class: 'b s', type: 'button', onclick: function () { st.page++; load(); } }, 'Next');
    function apply() { st.status = selStatus.value; st.pay = selPay.value; st.q = inQ.value.trim(); st.page = 0; load(); }
    selStatus.addEventListener('change', apply); selPay.addEventListener('change', apply); inQ.addEventListener('keydown', function (e) { if (e.key === 'Enter') apply(); });
    main.append(h('h1', {}, 'Service applications'), h('p', { class: 'sub' }, 'Every service a customer submits appears here, one row per service.'),
      h('div', { class: 'bar' }, h('div', {}, h('label', { for: 'f-status' }, 'Status'), selStatus), h('div', {}, h('label', { for: 'f-pay' }, 'Payment'), selPay), h('div', {}, h('label', { for: 'f-q' }, 'Search'), inQ), h('button', { class: 'b p', type: 'button', onclick: apply }, 'Search')),
      msg, h('div', { class: 'tw' }, h('table', { class: 't' }, h('thead', {}, h('tr', {}, ['Reference', 'Customer', 'Service', 'Amount', 'Payment', 'Status', 'Assigned', 'Submitted'].map(function (c) { return h('th', {}, c); }))), body)),
      h('div', { class: 'pg' }, info, h('div', { class: 'row', style: 'display:flex;gap:8px' }, prev, next)));

    async function load() {
      msg.textContent = '';
      try {
        var r = await rpc('admin_list_applications', { p_status: st.status || null, p_search: st.q || null, p_limit: st.size, p_offset: st.page * st.size, p_payment: st.pay || null });
        st.total = r.total; body.replaceChildren();
        if (!r.rows.length) body.append(h('tr', {}, h('td', { colspan: 8, class: 'empty' }, (inQ.value.trim() || selStatus.value || selPay.value) ? 'No applications match your search.' : 'No applications yet. They will appear here as customers submit them.')));
        r.rows.forEach(function (x) {
          var tr = h('tr', { tabindex: 0, role: 'button', 'aria-label': 'Open ' + x.reference, onclick: function () { openDetail(x.id); }, onkeydown: function (e) { if (e.key === 'Enter') openDetail(x.id); } },
            h('td', {}, h('b', {}, x.reference), h('div', { class: 'sub2' }, x.order_reference), (x.documents || x.uploads_to_review) ? h('div', { class: 'sub2' }, x.documents + ' sent · ' + x.uploads_to_review + ' to review') : null),
            h('td', {}, x.customer_name || '—', h('div', { class: 'sub2' }, x.customer_email || ''), x.account_type === 'agent' ? h('div', { class: 'sub2' }, 'Agent order') : null),
            h('td', {}, x.service), h('td', {}, x.amount == null ? 'To be confirmed' : money(x.amount), x.estimate ? h('div', { class: 'sub2' }, 'estimate') : null),
            h('td', {}, payBadge(x.payment_status)), h('td', {}, badge(x.status)), h('td', {}, x.assigned_to || '—'), h('td', {}, when(x.created_at)));
          body.append(tr);
        });
        var from = st.total ? st.page * st.size + 1 : 0, to = Math.min(st.total, (st.page + 1) * st.size);
        info.textContent = st.total ? 'Showing ' + from + ' to ' + to + ' of ' + st.total : '0 applications';
        prev.disabled = st.page === 0; next.disabled = to >= st.total;
      } catch (e) { msg.textContent = e.message; }
    }

    var dim = null;
    function closeDetail() { if (dim) { dim.remove(); dim = null; document.removeEventListener('keydown', esc); } }
    function esc(e) { if (e.key === 'Escape') closeDetail(); }
    async function openDetail(id) {
      closeDetail();
      var dr = h('div', { class: 'dr', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Application details' }, h('p', {}, 'Loading…'));
      dim = h('div', { class: 'dim', onclick: function (e) { if (e.target === dim) closeDetail(); } }, dr); document.body.append(dim); document.addEventListener('keydown', esc);
      await show(id, dr);
    }
    async function show(id, dr) {
      try { var d = await rpc('admin_application_detail', { p_item: id }); dr.replaceChildren(); render(d, dr, function () { return show(id, dr); }); }
      catch (e) { dr.replaceChildren(h('button', { class: 'b g x', type: 'button', onclick: closeDetail }, 'Close'), h('p', { class: 'err' }, e.message)); }
    }
    function box() { var el = h('div', { role: 'alert' }); return { el: el, ok: function (t) { el.className = 'okm'; el.textContent = t; }, bad: function (t) { el.className = 'err'; el.textContent = t; } }; }
    function act(btn, m, fn, okText, refresh) {
      return async function () {
        btn.disabled = true; m.bad('');
        try { var r = await fn(); await refresh(); load(); return r; } catch (e) { m.bad(e.message); btn.disabled = false; }
      };
    }
    async function view(bucket, path) {
      var w = window.open('about:blank', '_blank'); if (w) w.opener = null;
      var r = await sb.storage.from(bucket).createSignedUrl(path, 120);
      if (r.error || !r.data) { if (w) w.close(); throw new Error('Could not open the file.'); }
      if (w) w.location.href = r.data.signedUrl;
    }
    function section(title) { return h('div', { class: 'sec' }, h('h3', {}, title)); }

    function render(d, dr, refresh) {
      var it = d.item, c = d.customer, o = d.order, who = c.name || c.email || 'the customer';
      dr.append(h('button', { class: 'b g x', type: 'button', onclick: closeDetail }, 'Close'), h('h2', {}, it.service_name),
        h('div', { class: 'sub', style: 'margin:6px 0 0' }, it.reference + ' · order ' + o.reference + ' · ', badge(it.status)));

      var s1 = section('Customer and payment');
      s1.append(h('dl', { class: 'kv' }, h('dt', {}, 'Name'), h('dd', {}, c.name || '—'), h('dt', {}, 'Email'), h('dd', {}, c.email || '—'), h('dt', {}, 'Phone'), h('dd', {}, c.phone || '—'),
        h('dt', {}, 'Account'), h('dd', {}, o.account_type === 'agent' ? 'Agent (discounted price)' : 'Customer'), h('dt', {}, 'Payment'), h('dd', {}, payBadge(o.payment_status)),
        h('dt', {}, 'Submitted'), h('dd', {}, when(it.created_at)), it.quantity > 1 ? [h('dt', {}, 'Quantity'), h('dd', {}, String(it.quantity))] : null, o.bundle_name ? [h('dt', {}, 'Package'), h('dd', {}, o.bundle_name)] : null));
      dr.append(s1);

      var s2 = section('Fee');
      s2.append(h('dl', { class: 'kv' }, h('dt', {}, 'Standard price'), h('dd', {}, it.standard_price == null ? 'To be confirmed' : money(it.standard_price)), h('dt', {}, 'Charged'), h('dd', {}, it.charged_price == null ? 'To be confirmed' : money(it.charged_price) + (it.price_is_estimate ? ' (estimate)' : '')),
        h('dt', {}, 'Confirmed amount'), h('dd', {}, it.confirmed_price == null ? '—' : money(it.confirmed_price) + (it.price_note ? ' · ' + it.price_note : ''))));
      if (can('pricing.manage')) {
        var pi = h('input', { class: 'in', type: 'number', min: '0', step: '1', placeholder: 'Amount in naira', 'aria-label': 'Confirmed amount', value: it.confirmed_price == null ? '' : String(it.confirmed_price) });
        var pn = h('input', { class: 'in', placeholder: 'Note (optional)', 'aria-label': 'Price note', style: 'flex:1;min-width:160px' }), pm = box(), pb = h('button', { class: 'b p', type: 'button' }, 'Confirm amount');
        pb.addEventListener('click', act(pb, pm, function () { return rpc('admin_confirm_price', { p_item: it.id, p_price: pi.value === '' ? null : Number(pi.value), p_note: pn.value }); }, '', refresh));
        s2.append(h('div', { class: 'row' }, pi, pn, pb), pm.el);
      }
      dr.append(s2);

      var s3 = section('Status and assignment');
      if (can('applications.process')) {
        var ss = h('select', { 'aria-label': 'New status' }, STATUS.filter(function (x) { return x[0] !== 'awaiting_customer_info'; }).map(function (x) { return h('option', { value: x[0], selected: x[0] === it.status }, x[1]); }));
        var sn = h('textarea', { 'aria-label': 'Internal note', placeholder: 'Internal note (required if rejecting; not shown to the customer)' }), sm = box(), sb2 = h('button', { class: 'b p', type: 'button' }, 'Update status');
        sb2.addEventListener('click', act(sb2, sm, function () { return rpc('admin_set_item_status', { p_item: it.id, p_status: ss.value, p_note: sn.value }); }, '', refresh));
        var as = h('select', { 'aria-label': 'Assign to' }, h('option', { value: '' }, 'Not assigned'), staff.map(function (x) { return h('option', { value: x.id, selected: x.id === it.assigned_to }, x.name + ' (' + x.tier.replace('_', ' ') + ')'); }));
        var am = box(), ab = h('button', { class: 'b', type: 'button' }, 'Save assignment');
        ab.addEventListener('click', act(ab, am, function () { return rpc('admin_assign_item', { p_item: it.id, p_admin: as.value || null }); }, '', refresh));
        s3.append(h('div', { class: 'row' }, ss), sn, h('div', { class: 'row' }, sb2), sm.el, h('div', { class: 'row' }, as, ab), am.el);
      } else s3.append(h('p', { class: 'sub', style: 'margin:0' }, 'Assigned to: ' + (d.assigned_name || 'nobody') + '. You can view but not change this.'));
      dr.append(s3);

      if (can('applications.process')) {
        var s4 = section('Request information from the customer'), rt = h('textarea', { 'aria-label': 'What is missing', placeholder: 'Explain exactly what is missing. The customer receives this message and the status becomes "Awaiting customer information".' }), rm = box(), rb = h('button', { class: 'b', type: 'button' }, 'Send request');
        rb.addEventListener('click', act(rb, rm, function () { return rpc('admin_request_info', { p_item: it.id, p_message: rt.value }); }, '', refresh));
        s4.append(rt, h('div', { class: 'row' }, rb), rm.el); dr.append(s4);
      }

      var s5 = section('Application answers'), snap = Array.isArray(d.form_snapshot) ? d.form_snapshot : [], lab = {};
      snap.forEach(function (f) { if (f && f.id) lab[f.id] = f.label || f.id; });
      var keys = Object.keys(d.form_data || {});
      s5.append(keys.length ? h('dl', { class: 'kv' }, keys.map(function (k) { return [h('dt', {}, lab[k] || k.replace(/[_-]+/g, ' ')), h('dd', { style: 'white-space:pre-line;overflow-wrap:anywhere' }, pretty(d.form_data[k]))]; })) : h('p', { class: 'sub', style: 'margin:0' }, 'No answers were saved with this application.'));
      dr.append(s5);

      var s6 = section('Documents uploaded by the customer');
      if (!d.uploads.length) s6.append(h('p', { class: 'sub', style: 'margin:0' }, 'Nothing uploaded yet.'));
      d.uploads.forEach(function (u) {
        var um = box(), row = h('div', { class: 'li' }, h('b', {}, u.label || u.file_name || 'Document'), ' ', badge(u.review_status), h('div', { class: 'm' }, (u.file_name || '') + (u.size_bytes ? ' · ' + size(u.size_bytes) : '') + ' · ' + when(u.created_at) + (u.review_note ? ' · ' + u.review_note : '')));
        var vb = h('button', { class: 'b s', type: 'button' }, 'View'); vb.addEventListener('click', function () { view('customer-uploads', u.storage_path).catch(function (e) { um.bad(e.message); }); });
        var btns = h('div', { class: 'row' }, vb);
        if (can('documents.review')) {
          var okb = h('button', { class: 'b s', type: 'button' }, 'Accept'), nob = h('button', { class: 'b s d', type: 'button' }, 'Reject');
          okb.addEventListener('click', act(okb, um, function () { return rpc('admin_review_upload', { p_upload: u.id, p_status: 'accepted', p_note: null }); }, '', refresh));
          nob.addEventListener('click', act(nob, um, function () { var why = window.prompt('What is wrong with this document? The reason is saved with it.'); if (why == null) throw new Error(''); return rpc('admin_review_upload', { p_upload: u.id, p_status: 'rejected', p_note: why }); }, '', refresh));
          btns.append(okb, nob);
        }
        row.append(btns, um.el); s6.append(row);
      });
      dr.append(s6);

      var s7 = section('Documents sent to the customer');
      if (!d.documents.length) s7.append(h('p', { class: 'sub', style: 'margin:0' }, 'No documents sent yet.'));
      d.documents.forEach(function (x) {
        var dm = box(), opened = x.status !== 'delivered' ? '' : x.access_count > 0 ? 'Opened ' + x.access_count + (x.access_count === 1 ? ' time' : ' times') + ', first on ' + when(x.first_accessed_at) + ', last on ' + when(x.last_accessed_at) : 'Not opened yet';
        var row = h('div', { class: 'li' }, h('b', {}, x.title), ' ', badge(x.status, x.status === 'delivered' ? 'Delivered' : x.status === 'draft' ? 'Draft' : 'Withdrawn'),
          h('div', { class: 'm' }, (CL[x.category] || x.category) + ' · ' + (x.file_name || '') + ' · ' + size(x.size_bytes || 0) + (x.delivered_at ? ' · sent ' + when(x.delivered_at) : '')), x.description ? h('div', { class: 'm' }, 'Message: ' + x.description) : null, opened ? h('div', { class: 'm' }, opened) : null);
        var vb = h('button', { class: 'b s', type: 'button' }, 'View'); vb.addEventListener('click', function () { view('delivered-documents', x.storage_path).catch(function (e) { dm.bad(e.message); }); });
        var btns = h('div', { class: 'row' }, vb);
        if (can('documents.send')) {
          var tog = h('button', { class: 'b s', type: 'button' }, x.status === 'delivered' ? 'Withdraw' : 'Send to customer'), del = h('button', { class: 'b s d', type: 'button' }, 'Delete');
          tog.addEventListener('click', act(tog, dm, function () { if (x.status === 'delivered' && !window.confirm('Withdraw this document? The customer will no longer be able to open it.')) throw new Error(''); return rpc('admin_set_document_status', { p_doc: x.id, p_status: x.status === 'delivered' ? 'withdrawn' : 'delivered' }); }, '', refresh));
          del.addEventListener('click', act(del, dm, async function () { if (!window.confirm('Delete this document permanently? This cannot be undone.')) throw new Error(''); var p = await rpc('admin_delete_document', { p_doc: x.id }); await sb.storage.from('delivered-documents').remove([p]); }, '', refresh));
          btns.append(tog, del);
        }
        row.append(btns, dm.el); s7.append(row);
      });
      if (can('documents.send')) {
        var ff = h('input', { type: 'file', accept: '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png', 'aria-label': 'File to send' });
        var ft = h('input', { class: 'in', placeholder: 'Document title, e.g. CAC Certificate', 'aria-label': 'Document title', maxlength: '200', style: 'flex:1;min-width:200px' });
        var fc = h('select', { 'aria-label': 'Document category' }, CATS.map(function (x) { return h('option', { value: x[0] }, x[1]); }));
        var fd = h('textarea', { 'aria-label': 'Message to the customer', placeholder: 'Message to the customer (optional)', maxlength: '1000' }), fm = box(), fb = h('button', { class: 'b p', type: 'button' }, 'Send to customer');
        fb.addEventListener('click', async function () {
          fm.bad(''); var f = ff.files[0], title = ft.value.trim();
          if (!f) return fm.bad('Choose the file to send.'); if (OKTYPES.indexOf(f.type) < 0) return fm.bad('Only PDF, JPG or PNG files can be sent.');
          if (f.size > MAXB) return fm.bad('The file must be smaller than 25 MB.'); if (!title) return fm.bad('Enter a title for the document.');
          if (!window.confirm('Send "' + title + '" to ' + who + '? They will be notified and can download it from their Documents section.')) return;
          fb.disabled = true; fm.ok('Uploading…');
          var docId = crypto.randomUUID(), safe = f.name.replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80) || 'document', path = c.id + '/' + docId + '-' + safe;
          try {
            var up = await sb.storage.from('delivered-documents').upload(path, f, { contentType: f.type, upsert: false });
            if (up.error) throw new Error('The file could not be uploaded. Please try again.');
            try { await rpc('admin_send_document', { p_id: docId, p_item: it.id, p_category: fc.value, p_title: title, p_description: fd.value, p_storage_path: path, p_file_name: f.name, p_mime: f.type, p_size: f.size, p_send: true }); }
            catch (e) { await sb.storage.from('delivered-documents').remove([path]); throw e; }
            await refresh(); load();
          } catch (e) { fm.bad(e.message); fb.disabled = false; }
        });
        s7.append(h('h3', { style: 'margin-top:16px' }, 'Upload and send a document'), h('div', { class: 'row' }, ff), h('div', { class: 'row' }, ft, fc), fd, h('div', { class: 'row' }, fb), fm.el);
      }
      dr.append(s7);

      var s8 = section('Internal notes (never shown to the customer)');
      if (can('applications.process')) {
        var nt = h('textarea', { 'aria-label': 'New note', placeholder: 'Add a note for the team', maxlength: '2000' }), nm = box(), nb = h('button', { class: 'b', type: 'button' }, 'Add note');
        nb.addEventListener('click', act(nb, nm, function () { return rpc('admin_add_note', { p_item: it.id, p_body: nt.value }); }, '', refresh)); s8.append(nt, h('div', { class: 'row' }, nb), nm.el);
      }
      if (!d.notes.length) s8.append(h('p', { class: 'sub', style: 'margin:10px 0 0' }, 'No notes yet.'));
      d.notes.forEach(function (n) { s8.append(h('div', { class: 'li' }, n.body, h('div', { class: 'm' }, (n.author || 'Staff') + ' · ' + when(n.created_at)))); });
      dr.append(s8);

      var s9 = section('Activity');
      if (!d.timeline.length) s9.append(h('p', { class: 'sub', style: 'margin:0' }, 'No activity recorded yet.'));
      d.timeline.forEach(function (e) {
        var m = e.meta || {}, t = e.action;
        if (e.action === 'update.order_items' && m.status) t = 'Status changed: ' + String(m.status.old).replace(/_/g, ' ') + ' → ' + String(m.status.new).replace(/_/g, ' ');
        else if (e.action === 'update.order_items' && m.assigned_to) t = 'Assignment changed';
        else if (e.action === 'update.order_items' && m.confirmed_price) t = 'Fee confirmed';
        else if (e.action === 'insert.documents') t = 'Document added';
        else if (e.action === 'update.documents' && m.status) t = 'Document ' + String(m.status.new);
        else if (e.action === 'delete.documents') t = 'Document deleted';
        else if (e.action === 'document.download') t = 'Customer opened a document';
        s9.append(h('div', { class: 'li' }, t, h('div', { class: 'm' }, String(e.actor || 'system').replace('_', ' ') + ' · ' + when(e.at))));
      });
      dr.append(s9);
    }
    load();
  })();
})();
