(function () {
  var VP = window.VP, h = VP.h, rpc = VP.rpc, sb = VP.sb, when = VP.when;
  var STATUS = [['pending_approval', 'Pending approval'], ['under_review', 'Under review'], ['additional_information_required', 'Information requested'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['suspended', 'Suspended']];
  var SL = {}; STATUS.forEach(function (s) { SL[s[0]] = s[1]; });
  var badge = function (s) { return h('span', { class: 'st ' + s }, SL[s] || String(s).replace(/_/g, ' ')); };
  var dash = function (v) { return v == null || v === '' ? '—' : String(v); };

  (async function () {
    var L = await VPL.boot({ page: 'agents', title: 'Agent applications' }); if (!L) return;
    var main = L.main;
    if (!L.can('agents.review')) { main.append(h('div', { class: 'card' }, 'You do not have permission to review agent applications.')); return; }
    var st = { status: '', q: '', page: 0, size: 25, total: 0 };
    var selStatus = h('select', { id: 'f-status', 'aria-label': 'Filter by status' }, h('option', { value: '' }, 'All statuses'), STATUS.map(function (s) { return h('option', { value: s[0] }, s[1]); }));
    var inQ = h('input', { class: 'in', id: 'f-q', type: 'search', placeholder: 'Reference, name, email or phone', 'aria-label': 'Search agent applications', style: 'min-width:260px' });
    var body = h('tbody'), info = h('span'), msg = h('div', { class: 'err', role: 'alert' }), counts = h('p', { class: 'sub' });
    var prev = h('button', { class: 'b s', type: 'button', onclick: function () { st.page--; load(); } }, 'Previous');
    var next = h('button', { class: 'b s', type: 'button', onclick: function () { st.page++; load(); } }, 'Next');
    function apply() { st.status = selStatus.value; st.q = inQ.value.trim(); st.page = 0; load(); }
    selStatus.addEventListener('change', apply); inQ.addEventListener('keydown', function (e) { if (e.key === 'Enter') apply(); });
    main.append(h('h1', {}, 'Agent applications'), h('p', { class: 'sub' }, 'Review people who applied to become Veripoint agents. Approved and suspended agents are managed here too: use the status filter.'), counts,
      h('div', { class: 'bar' }, h('div', {}, h('label', { for: 'f-status' }, 'Status'), selStatus), h('div', {}, h('label', { for: 'f-q' }, 'Search'), inQ), h('button', { class: 'b p', type: 'button', onclick: apply }, 'Search')),
      msg, h('div', { class: 'tw' }, h('table', { class: 't' }, h('thead', {}, h('tr', {}, ['Reference', 'Applicant', 'State', 'Status', 'Submitted'].map(function (c) { return h('th', {}, c); }))), body)),
      h('div', { class: 'pg' }, info, h('div', { class: 'row', style: 'display:flex;gap:8px' }, prev, next)));

    async function load() {
      msg.textContent = '';
      try {
        var r = await rpc('admin_list_agent_applications', { p_status: st.status || null, p_search: st.q || null, p_limit: st.size, p_offset: st.page * st.size });
        st.total = r.total; body.replaceChildren();
        counts.textContent = STATUS.map(function (s) { return SL[s[0]] + ': ' + (r.counts[s[0]] || 0); }).join(' · ');
        if (!r.rows.length) body.append(h('tr', {}, h('td', { colspan: 5, class: 'empty' }, (inQ.value.trim() || selStatus.value) ? 'No applications match your search.' : 'No agent applications yet. They will appear here as people apply.')));
        r.rows.forEach(function (x) {
          body.append(h('tr', { tabindex: 0, role: 'button', 'aria-label': 'Open ' + x.reference, onclick: function () { openDetail(x.id); }, onkeydown: function (e) { if (e.key === 'Enter') openDetail(x.id); } },
            h('td', {}, h('b', {}, x.reference)), h('td', {}, x.full_name || '—', h('div', { class: 'sub2' }, x.email || '')), h('td', {}, dash(x.state_of_residence)), h('td', {}, badge(x.status)), h('td', {}, when(x.submitted_at))));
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
      var dr = h('div', { class: 'dr', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Agent application details' }, h('p', {}, 'Loading…'));
      dim = h('div', { class: 'dim', onclick: function (e) { if (e.target === dim) closeDetail(); } }, dr); document.body.append(dim); document.addEventListener('keydown', esc);
      await show(id, dr);
    }
    async function show(id, dr) {
      try { var d = await rpc('admin_agent_application_detail', { p_app: id }); dr.replaceChildren(); render(d, dr, function () { return show(id, dr); }); }
      catch (e) { dr.replaceChildren(h('button', { class: 'b g x', type: 'button', onclick: closeDetail }, 'Close'), h('p', { class: 'err' }, e.message)); }
    }
    function section(t) { return h('div', { class: 'sec' }, h('h3', {}, t)); }
    function kv(pairs) { var dl = h('dl', { class: 'kv' }); pairs.forEach(function (p) { dl.append(h('dt', {}, p[0]), h('dd', {}, p[1])); }); return dl; }
    function age(d) { if (!d) return ''; var b = new Date(d), n = new Date(), a = n.getFullYear() - b.getFullYear(); if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) a--; return ' (' + a + ' years)'; }

    function render(d, dr, refresh) {
      var a = d.application;
      dr.append(h('button', { class: 'b g x', type: 'button', onclick: closeDetail }, 'Close'), h('h2', {}, a.full_name),
        h('div', { class: 'sub', style: 'margin:6px 0 0' }, a.reference + ' · ', badge(a.status)));

      var s0 = section('Passport photograph'), ph = h('div', {});
      s0.append(ph); dr.append(s0);
      if (a.photo_object_key) {
        sb.storage.from('agent-files').createSignedUrl(a.photo_object_key, 300).then(function (r) {
          if (r.error || !r.data) { ph.append(h('p', { class: 'sub', style: 'margin:0' }, 'The photograph could not be opened. See the note after this step.')); return; }
          ph.append(h('img', { src: r.data.signedUrl, alt: 'Passport photograph of ' + a.full_name, style: 'max-width:180px;border-radius:10px;border:1px solid var(--ln)' }));
        });
      } else ph.append(h('p', { class: 'sub', style: 'margin:0' }, 'No photograph on file.'));

      function idFile(title, key, label) {
        var s = section(title), box = h('div', {});
        s.append(box); dr.append(s);
        if (!key) { box.append(h('p', { class: 'sub', style: 'margin:0' }, 'Not provided.')); return; }
        var pdf = /\.pdf$/i.test(key);
        sb.storage.from('agent-files').createSignedUrl(key, 300).then(function (r) {
          if (r.error || !r.data) { box.append(h('p', { class: 'sub', style: 'margin:0' }, 'This file could not be opened.')); return; }
          var url = r.data.signedUrl;
          if (!pdf) box.append(h('img', { src: url, alt: label + ' of ' + a.full_name, style: 'max-width:100%;max-height:320px;border-radius:10px;border:1px solid var(--ln);display:block;margin-bottom:8px' }));
          box.append(h('a', { class: 'b s', href: url, target: '_blank', rel: 'noopener noreferrer' }, pdf ? 'Open PDF' : 'Open full size'));
        });
      }
      idFile('NIN card', a.nin_object_key, 'NIN card');
      idFile('Selfie photo', a.selfie_object_key, 'Selfie photo');

      if (d.payment) {
        var pm = d.payment, sp = section('Annual fee'), STL = { used: 'Paid', paid: 'Paid (not yet used)', refund_due: 'Refund due', refunded: 'Refunded', initiated: 'Not paid' };
        var rows = [['Amount', '₦' + (pm.amount_kobo / 100).toLocaleString('en-NG')], ['Status', STL[pm.status] || pm.status], ['Paid', pm.paid_at ? when(pm.paid_at) : '—'], ['Paystack reference', pm.reference]];
        if (pm.refund_due_at) rows.push(['Refund due since', when(pm.refund_due_at)]);
        if (pm.refunded_at) rows.push(['Refunded', when(pm.refunded_at)]);
        sp.append(kv(rows));
        if (pm.status === 'refund_due') {
          var rm = h('div', { role: 'alert' }), rb = h('button', { class: 'b p', type: 'button' }, 'Mark as refunded');
          rb.addEventListener('click', async function () {
            if (!window.confirm('Have you refunded ₦10,000 to ' + a.full_name + ' in your Paystack dashboard? The applicant will be notified.')) return;
            rb.disabled = true; rm.className = ''; rm.textContent = '';
            try { await rpc('admin_mark_fee_refunded', { p_app: a.id }); await refresh(); load(); }
            catch (e) { rm.className = 'err'; rm.textContent = e.message; rb.disabled = false; }
          });
          sp.append(h('p', { class: 'sub', style: 'margin:10px 0 8px' }, 'This application was rejected. Refund ₦10,000 in your Paystack dashboard (Transactions, find the reference above, Refund), within 3 to 5 working days. Then click the button.'), rb, rm);
        }
        dr.append(sp);
      }

      var s1 = section('Applicant');
      s1.append(kv([['Full name', a.full_name], ['Email', dash(a.email)], ['Phone', dash(a.phone)], ['Date of birth', dash(a.date_of_birth) + age(a.date_of_birth)],
        ['State of origin', dash(a.state_of_origin)], ['State of residence', dash(a.state_of_residence)], ['Address', dash(a.residential_address)],
        ['Occupation', dash(a.occupation)], ['Education', dash(a.education_level)], ['Languages', dash(a.languages)], ['Submitted', when(a.submitted_at)],
        ['Privacy policy accepted', when(a.privacy_ack_at) + (a.privacy_ack_version ? ' (version ' + a.privacy_ack_version + ')' : '')], ['Marketing consent', a.marketing_consent ? 'Yes' : 'No'],
        ['Agent rules agreed', a.rules_ack_at ? when(a.rules_ack_at) + (a.rules_ack_version ? ' (version ' + a.rules_ack_version + ')' : '') : '—'],
        ['Identity check agreed', a.idcheck_ack_at ? when(a.idcheck_ack_at) + (a.idcheck_ack_version ? ' (version ' + a.idcheck_ack_version + ')' : '') : '—']]));
      dr.append(s1);
      var s2 = section('Why they want to be an agent'); s2.append(h('p', { style: 'margin:0;white-space:pre-wrap;overflow-wrap:anywhere' }, dash(a.motivation))); dr.append(s2);
      var s3 = section('Next of kin'); s3.append(kv([['Name', dash(a.nok_name)], ['Relationship', dash(a.nok_relationship)], ['Phone', dash(a.nok_phone)], ['Address', dash(a.nok_address)]])); dr.append(s3);
      if (d.files.length) { var sf = section('Documents from the applicant'); d.files.forEach(function (f) {
        var vb = h('button', { class: 'b s', type: 'button', style: 'margin-top:6px' }, 'View');
        vb.addEventListener('click', async function () {
          var w = window.open('about:blank', '_blank');
          var r = await sb.storage.from('agent-files').createSignedUrl(f.storage_path, 300);
          if (r.error || !r.data) { if (w) w.close(); window.alert('Could not open this file.'); return; }
          if (w) w.location.href = r.data.signedUrl; else window.location.href = r.data.signedUrl;
        });
        sf.append(h('div', { class: 'li' }, dash(f.label), h('div', { class: 'm' }, when(f.created_at)), vb));
      }); dr.append(sf); }

      var s4 = section('Decision');
      if (a.decision_note || a.decided_at) s4.append(h('p', { class: 'sub', style: 'margin:0 0 8px' }, (a.decided_by_name ? a.decided_by_name + ' · ' : '') + when(a.decided_at) + (a.decision_note ? ' · ' + a.decision_note : '')));
      var ACTIONS = {
        pending_approval: [['under_review', 'Start review', 'p', false, false], ['approved', 'Approve', 'p', false, true], ['additional_information_required', 'Request more information', 's', true, false], ['rejected', 'Reject', 's', true, true]],
        under_review: [['approved', 'Approve', 'p', false, true], ['additional_information_required', 'Request more information', 's', true, false], ['rejected', 'Reject', 's', true, true]],
        approved: [['suspended', 'Suspend agent', 's', true, true]],
        suspended: [['approved', 'Reactivate agent', 'p', false, true]]
      }[a.status] || [];
      if (!ACTIONS.length) s4.append(h('p', { class: 'sub', style: 'margin:0' }, a.status === 'additional_information_required' ? 'Waiting for the applicant’s reply. The application returns to “Under review” when they respond.' : 'No further action is available for this status.'));
      else {
        var nt = h('textarea', { class: 'in', 'aria-label': 'Note to the applicant', maxlength: '1000', placeholder: 'Note (the applicant sees it). Required to reject, request information or suspend.' }), m = h('div', { role: 'alert' });
        var btns = h('div', { class: 'row' });
        function say(c, t) { m.className = c; m.textContent = t; }
        ACTIONS.forEach(function (x) {
          var b = h('button', { class: 'b ' + x[2], type: 'button' }, x[1]);
          b.addEventListener('click', async function () {
            if (x[3] && !nt.value.trim()) { say('err', 'Please write a note first. The applicant will see it.'); return; }
            if (x[4] && !window.confirm(x[1] + ' — ' + a.full_name + '? The applicant will be notified.')) return;
            btns.querySelectorAll('button').forEach(function (k) { k.disabled = true; }); say('', '');
            try { await rpc('admin_decide_agent', { p_app: a.id, p_to: x[0], p_note: nt.value.trim() || null }); await refresh(); load(); }
            catch (e) { say('err', e.message); btns.querySelectorAll('button').forEach(function (k) { k.disabled = false; }); }
          });
          btns.append(b);
        });
        s4.append(nt, btns, m);
      }
      dr.append(s4);

      var s5 = section('History');
      if (!d.events.length) s5.append(h('p', { class: 'sub', style: 'margin:0' }, 'No history yet.'));
      d.events.forEach(function (e) {
        s5.append(h('div', { class: 'li' }, (e.from_status ? (SL[e.from_status] || e.from_status) + ' → ' : '') + (SL[e.to_status] || e.to_status), e.note ? h('div', {}, e.note) : null,
          h('div', { class: 'm' }, (e.actor || String(e.actor_role || 'system').replace('_', ' ')) + ' · ' + when(e.at))));
      });
      dr.append(s5);
    }
    load();
  })();
})();
