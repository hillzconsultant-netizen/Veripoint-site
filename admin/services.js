(function () {
  var VP = window.VP, h = VP.h, rpc = VP.rpc, money = VP.money, when = VP.when;
  var UNITS = [['flat', 'Flat fee'], ['per_year', 'Per year'], ['per_document', 'Per document'], ['per_class', 'Per trademark class (set in Pricing rules)'], ['per_million_increase', 'Per ₦1M of increase']];
  var SUF = { flat: '', per_year: ' / year', per_document: ' / document', per_class: ' / class', per_million_increase: ' / ₦1M' };
  var pill = function (on, a, b) { return h('span', { class: 'st ' + (on ? 'on' : 'off') }, on ? a : b); };

  (async function () {
    var L = await VPL.boot({ page: 'services', title: 'Service management' }); if (!L) return;
    var cs = L.can('services.manage'), cp = L.can('pricing.manage'), main = L.main;
    if (!cs && !cp) { main.append(h('div', { class: 'card' }, 'You do not have permission to manage services or prices.')); return; }
    var data, tab = 'services', dim = null;
    var panel = h('div'), msg = h('div', { class: 'err', role: 'alert' });
    async function reload() { data = await rpc('admin_list_services'); }
    var catName = function (id) { var c = data.categories.filter(function (x) { return x.id === id; })[0]; return c ? c.name : '—'; };
    var svcName = function (id) { var s = data.services.filter(function (x) { return x.id === id; })[0]; return s ? s.name : ''; };

    function close() { if (dim) { dim.remove(); dim = null; document.removeEventListener('keydown', onEsc); } }
    function onEsc(e) { if (e.key === 'Escape') close(); }
    function drawer(title, nodes) {
      close(); var dr = h('div', { class: 'dr', role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('button', { class: 'b g x', type: 'button', onclick: close }, 'Close'), h('h2', {}, title), nodes);
      dim = h('div', { class: 'dim', onclick: function (e) { if (e.target === dim) close(); } }, dr); document.body.append(dim); document.addEventListener('keydown', onEsc); return dr;
    }
    function field(label, input, hint) { return h('div', {}, h('label', {}, label), input, hint ? h('div', { class: 'hint' }, hint) : null); }
    function check(label, on, disabled) { var i = h('input', { type: 'checkbox', checked: on, disabled: disabled, 'aria-label': label }); return { el: h('label', { class: 'ck' }, i, label), get: function () { return i.checked; } }; }
    function box() { var el = h('div', { role: 'alert' }); return { el: el, bad: function (t) { el.className = 'err'; el.textContent = t; } }; }
    function priceText(s) {
      if (s.price_options && s.price_options.length) return s.price_options.length + ' options';
      return (s.standard_price == null ? 'To be confirmed' : money(s.standard_price)) + (SUF[s.unit] || '') + (s.is_approximate ? ' (approx.)' : '');
    }
    var save = function (btn, m, fn) { return async function () { btn.disabled = true; m.bad(''); try { var done = await fn(); if (done === false) { btn.disabled = false; return; } await reload(); render(); close(); } catch (e) { m.bad(e.message); btn.disabled = false; } }; };

    // ---------- services
    function servicesTab() {
      var rows = data.services.map(function (s) {
        return h('tr', { tabindex: 0, role: 'button', 'aria-label': 'Edit ' + s.name, onclick: function () { editService(s); }, onkeydown: function (e) { if (e.key === 'Enter') editService(s); } },
          h('td', {}, h('b', {}, s.name), h('div', { class: 'sub2' }, s.code)), h('td', {}, catName(s.category_id)), h('td', {}, priceText(s)),
          h('td', {}, pill(s.visible, 'Visible', 'Hidden')), h('td', {}, pill(s.agent_available, 'Available', 'No')), h('td', {}, s.featured ? '★' : '—'), h('td', {}, pill(s.active, 'Active', 'Disabled')));
      });
      return [cs ? h('div', { class: 'bar' }, h('button', { class: 'b p', type: 'button', onclick: function () { editService(null); } }, 'Add service')) : null,
        h('div', { class: 'tw' }, h('table', { class: 't' }, h('thead', {}, h('tr', {}, ['Service', 'Category', 'Price', 'Customers', 'Agents', 'Featured', 'Status'].map(function (c) { return h('th', {}, c); }))), h('tbody', {}, rows)))];
    }

    // ---------- service builder: customer form + required documents
    var FTYPES = [['text', 'Short text'], ['textarea', 'Long text'], ['number', 'Number'], ['date', 'Date'], ['select', 'Choice list'], ['checkbox', 'Tick box']];
    function slug(t, used) { var b = String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^[^a-z]+/, '').slice(0, 34) || 'field', k = b, n = 2; while (used[k]) { k = b.slice(0, 36) + '_' + n; n++; } used[k] = 1; return k; }
    function builder(S, canEdit) {
      var cfg = S.form_config && Array.isArray(S.form_config.sections) ? S.form_config : { sections: [] };
      var secs = cfg.sections.map(function (x) { return { title: x.title || '', fields: (x.fields || []).map(function (f) { return { key: f.key, label: f.label || '', type: f.type || 'text', required: !!f.required, options: (f.options || []).join('\n'), help: f.help || '' }; }) }; });
      var docs = (Array.isArray(S.doc_checklist) ? S.doc_checklist : []).map(function (x) { return { key: x.key, label: x.label || '', required: x.required !== false, help: x.help || '' }; });
      var root = h('div', { class: 'sec' }), body = h('div'), pv = h('div'), m = box();
      function mv(arr, i, d) { var j = i + d; if (j < 0 || j >= arr.length) return; var t = arr[i]; arr[i] = arr[j]; arr[j] = t; draw(); }
      function inp(label, val, on, ph, w) { var i = h('input', { class: 'in', 'aria-label': label, value: val, disabled: !canEdit, placeholder: ph || '', maxlength: '150', style: w ? 'flex:' + w : '' }); i.addEventListener('input', function () { on(i.value); }); return i; }
      function draw() {
        body.replaceChildren(); pv.replaceChildren();
        body.append(h('h4', { style: 'margin:14px 0 6px' }, 'Form questions'));
        if (!secs.length) body.append(h('p', { class: 'hint' }, 'No questions yet. Add a section, such as “Applicant details”, then add fields to it.'));
        secs.forEach(function (sc, si) {
          var card = h('div', { class: 'card', style: 'margin:10px 0;padding:12px' });
          card.append(h('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap' }, inp('Section title', sc.title, function (v) { sc.title = v; }, 'Section title, e.g. Applicant details', 1),
            canEdit ? h('button', { class: 'b s', type: 'button', 'aria-label': 'Move section up', onclick: function () { mv(secs, si, -1); } }, '↑') : null,
            canEdit ? h('button', { class: 'b s', type: 'button', 'aria-label': 'Move section down', onclick: function () { mv(secs, si, 1); } }, '↓') : null,
            canEdit ? h('button', { class: 'b s d', type: 'button', onclick: function () { if (!sc.fields.length || window.confirm('Remove this section and its fields?')) { secs.splice(si, 1); draw(); } } }, 'Remove section') : null));
          sc.fields.forEach(function (f, fi) {
            var ty = h('select', { 'aria-label': 'Field type', disabled: !canEdit }, FTYPES.map(function (t) { return h('option', { value: t[0], selected: t[0] === f.type }, t[1]); }));
            ty.addEventListener('change', function () { f.type = ty.value; draw(); });
            var rq = check('Required', f.required, !canEdit); rq.el.querySelector('input').addEventListener('change', function () { f.required = rq.get(); });
            var row = h('div', { style: 'border-top:1px solid var(--ln,#e8e2d4);padding:10px 0;margin-top:8px' });
            row.append(h('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap' }, inp('Field label', f.label, function (v) { f.label = v; }, 'Question, e.g. Proposed name', 2), ty, rq.el,
              canEdit ? h('button', { class: 'b s', type: 'button', 'aria-label': 'Move field up', onclick: function () { mv(sc.fields, fi, -1); } }, '↑') : null,
              canEdit ? h('button', { class: 'b s', type: 'button', 'aria-label': 'Move field down', onclick: function () { mv(sc.fields, fi, 1); } }, '↓') : null,
              canEdit ? h('button', { class: 'b s d', type: 'button', onclick: function () { sc.fields.splice(fi, 1); draw(); } }, 'Remove') : null));
            if (f.type === 'select') { var ot = h('textarea', { 'aria-label': 'Options, one per line', disabled: !canEdit, placeholder: 'One option per line (at least 2)', style: 'margin-top:6px;min-height:70px' }, f.options); ot.addEventListener('input', function () { f.options = ot.value; }); row.append(ot); }
            row.append(h('div', { style: 'margin-top:6px' }, inp('Help text', f.help, function (v) { f.help = v; }, 'Optional help text shown under the question')));
            card.append(row);
          });
          if (canEdit) card.append(h('button', { class: 'b s', type: 'button', style: 'margin-top:10px', onclick: function () { sc.fields.push({ key: null, label: '', type: 'text', required: true, options: '', help: '' }); draw(); } }, 'Add field'));
          body.append(card);
        });
        if (canEdit) body.append(h('button', { class: 'b s', type: 'button', onclick: function () { secs.push({ title: '', fields: [] }); draw(); } }, 'Add section'));
        body.append(h('h4', { style: 'margin:18px 0 6px' }, 'Documents the customer must upload'));
        if (!docs.length) body.append(h('p', { class: 'hint' }, 'No documents yet. Examples: Government ID, Passport photograph.'));
        docs.forEach(function (d, di) {
          var rq = check('Required', d.required, !canEdit); rq.el.querySelector('input').addEventListener('change', function () { d.required = rq.get(); });
          body.append(h('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:6px 0' }, inp('Document name', d.label, function (v) { d.label = v; }, 'Document name, e.g. Government ID', 2), rq.el,
            canEdit ? h('button', { class: 'b s', type: 'button', 'aria-label': 'Move document up', onclick: function () { mv(docs, di, -1); } }, '↑') : null,
            canEdit ? h('button', { class: 'b s', type: 'button', 'aria-label': 'Move document down', onclick: function () { mv(docs, di, 1); } }, '↓') : null,
            canEdit ? h('button', { class: 'b s d', type: 'button', onclick: function () { docs.splice(di, 1); draw(); } }, 'Remove') : null));
        });
        if (canEdit) body.append(h('button', { class: 'b s', type: 'button', onclick: function () { docs.push({ key: null, label: '', required: true, help: '' }); draw(); } }, 'Add document'));
        pv.append(h('h4', { style: 'margin:18px 0 6px' }, 'Preview (what customers will see)'));
        var pc = h('div', { class: 'card', style: 'padding:14px;background:#fff' }); pv.append(pc);
        if (!secs.length && !docs.length) pc.append(h('p', { class: 'hint', style: 'margin:0' }, 'Nothing to preview yet.'));
        secs.forEach(function (sc) {
          pc.append(h('h3', { style: 'margin:10px 0 6px' }, sc.title || 'Untitled section'));
          sc.fields.forEach(function (f) {
            var ctl = f.type === 'textarea' ? h('textarea', { disabled: true }) : f.type === 'select' ? h('select', { disabled: true }, h('option', {}, 'Choose…'), f.options.split('\n').map(function (o) { return o.trim(); }).filter(Boolean).map(function (o) { return h('option', {}, o); })) : h('input', { class: 'in', disabled: true, type: f.type === 'checkbox' ? 'checkbox' : f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text' });
            pc.append(h('div', { style: 'margin:8px 0' }, h('label', {}, (f.label || 'Untitled field') + (f.required ? ' *' : '')), ctl, f.help ? h('div', { class: 'hint' }, f.help) : null));
          });
        });
        if (docs.length) { pc.append(h('h3', { style: 'margin:14px 0 6px' }, 'Documents')); docs.forEach(function (d) { pc.append(h('div', { style: 'margin:8px 0' }, h('label', {}, (d.label || 'Untitled document') + (d.required ? ' *' : '')), h('input', { type: 'file', disabled: true }))); }); }
      }
      draw();
      var sv = h('button', { class: 'b p', type: 'button', style: 'margin-top:12px' }, 'Save form and documents');
      sv.addEventListener('click', async function () {
        m.bad(''); sv.disabled = true;
        try {
          var usedF = {}, form = { sections: [] };
          secs.forEach(function (sc) { sc.fields.forEach(function (f) { if (f.key) usedF[f.key] = 1; }); });
          for (var i = 0; i < secs.length; i++) {
            var sc = secs[i]; if (!sc.title.trim()) throw new Error('Every section needs a title.');
            var fields = [];
            for (var j = 0; j < sc.fields.length; j++) {
              var f = sc.fields[j]; if (!f.label.trim()) throw new Error('Every field needs a label (section “' + sc.title.trim() + '”).');
              var o = { key: f.key || slug(f.label, usedF), label: f.label.trim(), type: f.type, required: !!f.required };
              if (f.type === 'select') { o.options = f.options.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); if (o.options.length < 2) throw new Error('The choice field “' + f.label.trim() + '” needs at least 2 options.'); }
              if (f.help.trim()) o.help = f.help.trim(); fields.push(o);
            }
            form.sections.push({ title: sc.title.trim(), fields: fields });
          }
          var usedD = {}; docs.forEach(function (d) { if (d.key) usedD[d.key] = 1; });
          var dl = docs.map(function (d) { if (!d.label.trim()) throw new Error('Every document needs a name.'); var o = { key: d.key || slug(d.label, usedD), label: d.label.trim(), required: !!d.required }; if (d.help.trim()) o.help = d.help.trim(); return o; });
          await rpc('admin_save_service_form', { p_id: S.id, p_form: form.sections.length ? form : null, p_docs: dl.length ? dl : null });
          m.el.className = 'okm'; m.el.textContent = 'Saved. Note: the website shows this form once the website update for new services is installed.'; await reload();
        } catch (e) { m.bad(e.message); }
        sv.disabled = false;
      });
      root.append(h('h3', {}, 'Customer form and documents'), h('p', { class: 'hint' }, 'Design the questions customers answer and the documents they upload for this service.'), body, canEdit ? sv : null, m.el, pv);
      return root;
    }
    async function editService(s) {
      var isNew = !s, S = s || { visible: true, agent_available: true, featured: false, active: true, unit: 'flat', is_approximate: false, sort: 0 };
      var code = h('input', { class: 'in', 'aria-label': 'Service code', value: S.code || '', readonly: !isNew, placeholder: 'e.g. npp or tax_clearance' });
      code.addEventListener('input', function () { code.value = code.value.toLowerCase().replace(/[^a-z0-9_]+/g, '_'); });
      var name = h('input', { class: 'in', 'aria-label': 'Service name', value: S.name || '', disabled: !cs, maxlength: '120' });
      var desc = h('textarea', { 'aria-label': 'Description', disabled: !cs, maxlength: '1000' }, S.description || '');
      var cat = h('select', { 'aria-label': 'Category', disabled: !cs }, h('option', { value: '' }, 'No category'), data.categories.map(function (c) { return h('option', { value: c.id, selected: c.id === S.category_id }, c.name + (c.active ? '' : ' (hidden)')); }));
      var price = h('input', { class: 'in', type: 'number', min: '0', step: '1', 'aria-label': 'Price in naira', value: S.standard_price == null ? '' : String(S.standard_price), disabled: !cp, placeholder: 'Leave empty if the price is confirmed later' });
      var unit = h('select', { 'aria-label': 'Price type', disabled: !cp }, UNITS.map(function (u) { return h('option', { value: u[0], selected: u[0] === S.unit }, u[1]); }));
      var approx = check('Estimated price (shown as "approx." and confirmed before payment)', S.is_approximate, !cp);
      var proc = h('input', { class: 'in', 'aria-label': 'Estimated processing time', value: S.est_processing || '', disabled: !cs, maxlength: '100', placeholder: 'e.g. 5 to 7 working days' });
      var req = h('textarea', { 'aria-label': 'Requirements', disabled: !cs, maxlength: '2000', placeholder: 'What the customer needs to provide' }, S.requirements || '');
      var vis = check('Visible to customers', S.visible, !cs), agt = check('Available to agents', S.agent_available, !cs), feat = check('Featured on the homepage', S.featured, !cs), act = check('Active (untick to disable this service)', S.active, !cs);
      var sort = h('input', { class: 'in', type: 'number', min: '0', max: '9999', 'aria-label': 'Order number', value: String(S.sort || 0), disabled: !cs });
      var optBox = h('div'), opts = (S.price_options || []).map(function (o) { return { label: o.label, price: o.price }; });
      function drawOpts() {
        optBox.replaceChildren(); opts.forEach(function (o, i) {
          var l = h('input', { class: 'in', 'aria-label': 'Option name ' + (i + 1), value: o.label, disabled: !cp, placeholder: 'e.g. Standard' }), p = h('input', { class: 'in', type: 'number', min: '0', step: '1', 'aria-label': 'Option price ' + (i + 1), value: o.price == null ? '' : String(o.price), disabled: !cp, placeholder: 'Naira' });
          l.addEventListener('input', function () { o.label = l.value; }); p.addEventListener('input', function () { o.price = p.value === '' ? null : Number(p.value); });
          optBox.append(h('div', { class: 'opt' }, l, p, cp ? h('button', { class: 'b s d', type: 'button', 'aria-label': 'Remove option ' + (i + 1), onclick: function () { opts.splice(i, 1); drawOpts(); } }, 'Remove') : h('span')));
        });
      }
      drawOpts();
      var m = box(), sb = h('button', { class: 'b p', type: 'button' }, isNew ? 'Create service' : 'Save service');
      sb.addEventListener('click', save(sb, m, async function () {
        var p = { name: name.value, description: desc.value, category_id: cat.value || null, est_processing: proc.value, requirements: req.value, visible: vis.get(), agent_available: agt.get(), featured: feat.get(), active: act.get(), sort: sort.value === '' ? 0 : Number(sort.value) };
        var pr = { standard_price: price.value === '' ? null : Number(price.value), unit: unit.value, is_approximate: approx.get(), price_options: opts.length ? opts.filter(function (o) { return o.label.trim(); }).map(function (o) { return { label: o.label.trim(), price: o.price }; }) : null };
        var payload = {}; if (cs) Object.assign(payload, p); if (cp) Object.assign(payload, pr); if (isNew) payload.code = code.value.trim().toLowerCase();
        if (!isNew && cp && pr.standard_price !== S.standard_price && !window.confirm('Change the price of "' + S.name + '" from ' + (S.standard_price == null ? 'to be confirmed' : money(S.standard_price)) + ' to ' + (pr.standard_price == null ? 'to be confirmed' : money(pr.standard_price)) + '?\n\nApplications already submitted keep the price they were agreed at.')) return false;
        await rpc('admin_save_service', { p_id: isNew ? null : S.id, p_data: payload });
        if (isNew) { await reload(); render(); var created = data.services.filter(function (x) { return x.code === payload.code; })[0]; close(); if (created) setTimeout(function () { editService(created); }, 0); return false; }
      }));
      var nodes = [isNew ? field('Code (cannot be changed later)', code, 'Lowercase letters, numbers and underscores only, 2 to 30 characters, starting with a letter. For example: npp. Capital letters are converted for you.') : field('Code', code), field('Name', name), field('Description', desc), field('Category', cat),
        h('div', { class: 'sec' }, h('h3', {}, 'Price'), cp ? null : h('div', { class: 'hint' }, 'You need pricing permission to change prices.'), field('Price in naira', price), field('Price type', unit), approx.el,
          h('label', {}, 'Price options (optional, for services priced by choice such as SCUML sectors)'), optBox, cp ? h('button', { class: 'b s', type: 'button', style: 'margin-top:8px', 'aria-label': 'Add price option', onclick: function () { opts.push({ label: '', price: null }); drawOpts(); } }, 'Add price option') : null,
          h('div', { class: 'hint' }, 'Existing applications always keep the price they were agreed at.')),
        field('Estimated processing time', proc), field('Requirements', req), vis.el, agt.el, feat.el, act.el, field('Order number (smaller shows first)', sort), isNew ? h('p', { class: 'hint' }, 'After you create the service, this panel reopens so you can design its form and required documents.') : null, h('div', { class: 'row', style: 'display:flex;gap:10px;margin-top:16px' }, sb), m.el];
      var dr = drawer(isNew ? 'Add service' : S.name, nodes);
      if (!isNew) {
        dr.append(builder(S, cs));
        var hist = h('div', { class: 'sec' }, h('h3', {}, 'Price history'), h('p', { class: 'sub', style: 'margin:0' }, 'Loading…')); dr.append(hist);
        try {
          var hs = await rpc('admin_service_history', { p_service: S.id }); hist.replaceChildren(h('h3', {}, 'Price history'));
          if (!hs.length) hist.append(h('p', { class: 'sub', style: 'margin:0' }, 'No price changes recorded yet.'));
          hs.forEach(function (x) { hist.append(h('div', { class: 'li' }, (x.old_price == null ? 'To be confirmed' : money(x.old_price)) + ' → ' + (x.new_price == null ? 'To be confirmed' : money(x.new_price)), h('div', { class: 'm' }, (x.by || 'System') + ' · ' + when(x.at)))); });
        } catch (e) { hist.append(h('p', { class: 'err' }, e.message)); }
      }
    }

    // ---------- packages
    function bundlesTab() {
      var rows = data.bundles.map(function (b) {
        return h('tr', { tabindex: 0, role: 'button', 'aria-label': 'Edit ' + b.name, onclick: function () { editBundle(b); }, onkeydown: function (e) { if (e.key === 'Enter') editBundle(b); } },
          h('td', {}, h('b', {}, b.name), h('div', { class: 'sub2' }, b.code)), h('td', {}, money(b.price)), h('td', {}, b.service_ids.map(svcName).join(', ')), h('td', {}, pill(b.active, 'Active', 'Disabled')));
      });
      return [cs ? h('div', { class: 'bar' }, h('button', { class: 'b p', type: 'button', onclick: function () { editBundle(null); } }, 'Add package')) : null,
        h('div', { class: 'tw' }, h('table', { class: 't' }, h('thead', {}, h('tr', {}, ['Package', 'Price', 'Includes', 'Status'].map(function (c) { return h('th', {}, c); }))), h('tbody', {}, rows)))];
    }
    function editBundle(b) {
      var isNew = !b, B = b || { active: true, sort: 0, service_ids: [] };
      var code = h('input', { class: 'in', 'aria-label': 'Package code', value: B.code || '', readonly: !isNew }), name = h('input', { class: 'in', 'aria-label': 'Package name', value: B.name || '', disabled: !cs, maxlength: '120' });
      var desc = h('textarea', { 'aria-label': 'Package description', disabled: !cs, maxlength: '1000' }, B.description || '');
      var price = h('input', { class: 'in', type: 'number', min: '0', step: '1', 'aria-label': 'Package price in naira', value: B.price == null ? '' : String(B.price), disabled: !cp });
      var act = check('Active', B.active, !cs), sort = h('input', { class: 'in', type: 'number', min: '0', max: '9999', 'aria-label': 'Package order number', value: String(B.sort || 0), disabled: !cs });
      var picks = data.services.map(function (s) { return { s: s, c: check(s.name, B.service_ids.indexOf(s.id) >= 0, !cs) }; });
      var m = box(), sb = h('button', { class: 'b p', type: 'button' }, isNew ? 'Create package' : 'Save package');
      sb.addEventListener('click', save(sb, m, async function () {
        var payload = {}; if (cs) Object.assign(payload, { name: name.value, description: desc.value, active: act.get(), sort: sort.value === '' ? 0 : Number(sort.value), service_ids: picks.filter(function (x) { return x.c.get(); }).map(function (x) { return x.s.id; }) });
        if (cp) payload.price = price.value === '' ? null : Number(price.value); if (isNew) payload.code = code.value.trim().toLowerCase();
        if (!isNew && cp && payload.price !== B.price && !window.confirm('Change the package price from ' + money(B.price) + ' to ' + money(payload.price) + '?\n\nApplications already submitted keep their price.')) return false;
        await rpc('admin_save_bundle', { p_id: isNew ? null : B.id, p_data: payload });
      }));
      drawer(isNew ? 'Add package' : B.name, [field(isNew ? 'Code (cannot be changed later)' : 'Code', code), field('Name', name), field('Description', desc), field('Package price in naira', price, cp ? 'This fixed price replaces the individual prices when the package is chosen.' : 'You need pricing permission to change prices.'),
        h('label', {}, 'Services included'), h('div', { class: 'sec', style: 'margin-top:6px' }, picks.map(function (x) { return x.c.el; })), act.el, field('Order number', sort), h('div', { style: 'margin-top:16px' }, sb), m.el]);
    }

    // ---------- pricing rules
    function pricingTab() {
      var dm = box(), tm = box(), disc = data.settings.agent_discount_percent, tr = data.settings.trademark_rules || {};
      var di = h('input', { class: 'in', type: 'number', min: '0', max: '100', step: '0.5', 'aria-label': 'Agent discount percent', value: String(disc), disabled: !cp, style: 'max-width:160px' });
      var ex = h('div', { class: 'hint' }), upd = function () { var v = Number(di.value); ex.textContent = isFinite(v) && v >= 0 && v <= 100 ? 'Example: a ₦30,000 service costs an approved agent ' + money(Math.round(30000 * (100 - v) / 100)) + '.' : ''; }; di.addEventListener('input', upd); upd();
      var db = h('button', { class: 'b p', type: 'button', disabled: !cp }, 'Save agent discount');
      db.addEventListener('click', async function () { db.disabled = true; dm.bad(''); try { await rpc('admin_set_pricing_setting', { p_key: 'agent_discount_percent', p_value: di.value === '' ? null : Number(di.value) }); await reload(); render(); } catch (e) { dm.bad(e.message); db.disabled = false; } });
      var t1 = h('input', { class: 'in', type: 'number', min: '0', step: '1', 'aria-label': 'Trademark one class price', value: String(tr.one_class), disabled: !cp }), t3 = h('input', { class: 'in', type: 'number', min: '0', step: '1', 'aria-label': 'Trademark three or more classes, price per class', value: String(tr.three_plus_per_class), disabled: !cp });
      var tb = h('button', { class: 'b p', type: 'button', disabled: !cp }, 'Save trademark prices');
      tb.addEventListener('click', async function () { tb.disabled = true; tm.bad(''); try { await rpc('admin_set_pricing_setting', { p_key: 'trademark_rules', p_value: { one_class: t1.value === '' ? null : Number(t1.value), three_plus_per_class: t3.value === '' ? null : Number(t3.value) } }); await reload(); render(); } catch (e) { tm.bad(e.message); tb.disabled = false; } });
      return [h('div', { class: 'sec' }, h('h3', {}, 'Agent discount'), h('p', { class: 'sub', style: 'margin:0 0 8px' }, 'Approved agents get this percentage off every service, package and calculated fee. It applies to new orders only.'), field('Discount percent', di), ex, h('div', { class: 'row', style: 'display:flex;margin-top:12px' }, db), dm.el),
        h('div', { class: 'sec' }, h('h3', {}, 'Trademark prices'), h('p', { class: 'sub', style: 'margin:0 0 8px' }, 'One class has a fixed price. Exactly two classes is always a quote. Three or more classes are charged per class.'), field('One class (naira)', t1), field('Per class when three or more (naira)', t3), h('div', { class: 'row', style: 'display:flex;margin-top:12px' }, tb), tm.el),
        cp ? null : h('p', { class: 'hint' }, 'You need pricing permission to change these.')];
    }

    // ---------- categories
    function categoriesTab() {
      var rows = data.categories.map(function (c) { return h('tr', { tabindex: 0, role: 'button', 'aria-label': 'Edit ' + c.name, onclick: function () { editCat(c); }, onkeydown: function (e) { if (e.key === 'Enter') editCat(c); } }, h('td', {}, h('b', {}, c.name), h('div', { class: 'sub2' }, c.slug)), h('td', {}, String(c.sort)), h('td', {}, pill(c.active, 'Active', 'Hidden'))); });
      return [h('div', { class: 'bar' }, h('button', { class: 'b p', type: 'button', onclick: function () { editCat(null); } }, 'Add category')), h('div', { class: 'tw' }, h('table', { class: 't' }, h('thead', {}, h('tr', {}, ['Category', 'Order', 'Status'].map(function (c) { return h('th', {}, c); }))), h('tbody', {}, rows)))];
    }
    function editCat(c) {
      var isNew = !c, C = c || { active: true, sort: 0 };
      var slug = h('input', { class: 'in', 'aria-label': 'Category short name', value: C.slug || '', readonly: !isNew, placeholder: 'e.g. licences' }), name = h('input', { class: 'in', 'aria-label': 'Category name', value: C.name || '', maxlength: '80' });
      var sort = h('input', { class: 'in', type: 'number', min: '0', max: '9999', 'aria-label': 'Category order number', value: String(C.sort || 0) }), act = check('Active (untick to hide)', C.active, false);
      var m = box(), sb = h('button', { class: 'b p', type: 'button' }, isNew ? 'Create category' : 'Save category');
      sb.addEventListener('click', save(sb, m, async function () { await rpc('admin_save_category', { p_id: isNew ? null : C.id, p_slug: slug.value.trim(), p_name: name.value, p_sort: sort.value === '' ? 0 : Number(sort.value), p_active: act.get() }); }));
      drawer(isNew ? 'Add category' : C.name, [field(isNew ? 'Short name (cannot be changed later)' : 'Short name', slug), field('Name', name), field('Order number (smaller shows first)', sort), act.el, h('div', { style: 'margin-top:16px' }, sb), m.el]);
    }

    // ---------- shell
    var TABS = [['services', 'Services', true], ['bundles', 'Packages', true], ['pricing', 'Pricing rules', cp], ['categories', 'Categories', cs]].filter(function (t) { return t[2]; });
    var tabBar = h('div', { class: 'tabs', role: 'tablist' });
    function fill(el, kids) { el.replaceChildren(); [].concat(kids).flat(Infinity).forEach(function (c) { if (c) el.append(c); }); }
    function render() {
      fill(tabBar, TABS.map(function (t) { return h('button', { class: 'tab', role: 'tab', type: 'button', 'aria-selected': t[0] === tab ? 'true' : 'false', onclick: function () { tab = t[0]; close(); render(); } }, t[1]); }));
      fill(panel, tab === 'services' ? servicesTab() : tab === 'bundles' ? bundlesTab() : tab === 'pricing' ? pricingTab() : categoriesTab());
    }
    main.append(h('h1', {}, 'Service management'), h('p', { class: 'sub' }, 'Services, prices, packages, the agent discount and trademark pricing. Applications already submitted always keep the price they were agreed at.'), tabBar, msg, panel);
    try { await reload(); render(); } catch (e) { msg.textContent = e.message; }
  })();
})();
