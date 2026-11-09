(function () {
  var VP = window.VP, h = VP.h;
  (async function () {
    var L = await VPL.boot({ page: 'dashboard', title: 'Dashboard' }); if (!L) return;
    var c = L.ctx, n = h('div', { class: 'big' }, '…');
    var chips = h('div', { class: 'chips' }, (c.permissions || []).map(function (p) { return h('span', { class: 'chip' }, p); }));
    if (!(c.permissions || []).length) chips.textContent = 'No permissions assigned yet. Ask the Super Admin.';
    L.main.append(h('h1', {}, 'Dashboard'), h('p', { class: 'sub' }, 'Welcome' + (c.full_name ? ', ' + c.full_name : '') + '.'),
      h('div', { class: 'grid' },
        h('div', { class: 'card' }, h('h3', {}, 'Services in catalogue'), n, h('div', { class: 'sub', style: 'margin:4px 0 0' }, 'Read live from the database')),
        h('div', { class: 'card' }, h('h3', {}, 'Session'), h('div', { class: 'sub', style: 'margin:0' }, 'Signed in with two-step verification. You are signed out after ' + (VP_CONFIG.idleMinutes || 30) + ' minutes of inactivity or when you close this tab.'))),
      h('div', { class: 'card' }, h('h3', {}, 'Your permissions'), chips),
      h('div', { class: 'card' }, h('h3', {}, 'Where to start'), h('p', { class: 'sub', style: 'margin:0' }, L.can('applications.view') ? 'Open Service Applications in the menu to see submitted applications, update their status and send completed documents to customers.' : 'Your account has no application permissions yet. Ask the Super Admin.')));
    var r = await VP.sb.from('services').select('id', { count: 'exact', head: true });
    n.textContent = r.error ? 'n/a' : String(r.count);
  })();
})();
