(function () {
  var sb = VP.sb, $ = VP.$;
  var GENERIC = 'Sign-in failed. Check your details and try again.';
  var fails = 0, enrol = null;
  function show(m, ok) { var e = $('#msg'); e.textContent = m || ''; e.className = 'msg' + (ok ? ' ok' : ''); }
  function step(n) { ['creds', 'reset', 'code', 'enroll'].forEach(function (s) { $('#s-' + s).hidden = s !== n; }); }
  function backoff() {
    fails++; var s = Math.min(60, Math.pow(2, fails)), b = $('#go'); b.disabled = true; b.textContent = 'Try again in ' + s + 's';
    var iv = setInterval(function () { s--; if (s > 0) b.textContent = 'Try again in ' + s + 's'; else { clearInterval(iv); b.disabled = false; b.textContent = 'Sign in'; } }, 1000);
  }
  async function reject() { await sb.auth.signOut(); try { sessionStorage.clear(); } catch (_) {} backoff(); show(GENERIC); step('creds'); }
  async function finish() {
    var c = await VP.ctx();
    if (!c) { await reject(); return; }
    await VP.logEvent('login');
    location.replace('/admin/dashboard');
  }
  async function verify(factorId, code) {
    var ch = await sb.auth.mfa.challenge({ factorId: factorId });
    if (ch.error) return false;
    var v = await sb.auth.mfa.verify({ factorId: factorId, challengeId: ch.data.id, code: code });
    return !v.error;
  }
  async function afterPassword() {
    var pre = await sb.rpc('admin_precheck');
    if (pre.error || pre.data !== true) { await reject(); return; }
    var a = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (a.data && a.data.currentLevel === 'aal2') { await finish(); return; }
    if (a.data && a.data.nextLevel === 'aal2') { show(''); step('code'); $('#code').focus(); return; }
    var lf = await sb.auth.mfa.listFactors();
    if (lf.data && lf.data.all) { for (var x of lf.data.all) if (x.status === 'unverified') await sb.auth.mfa.unenroll({ factorId: x.id }); }
    var en = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Veripoint admin ' + Date.now() });
    if (en.error) { show('Could not start two-step setup. Please try again.'); await sb.auth.signOut(); step('creds'); return; }
    enrol = en.data.id; $('#qr').src = en.data.totp.qr_code; $('#secret').textContent = en.data.totp.secret;
    show(''); step('enroll'); $('#ecode').focus();
  }
  $('#tg').onclick = function () { var p = $('#pw'), h = p.type === 'password'; p.type = h ? 'text' : 'password'; this.textContent = h ? 'Hide' : 'Show'; };
  $('#forgot').onclick = function () { show(''); $('#remail').value = $('#email').value; step('reset'); };
  $('#back1').onclick = function () { show(''); step('creds'); };
  $('#f-creds').onsubmit = async function (e) {
    e.preventDefault(); var em = $('#email').value.trim(), pw = $('#pw').value;
    if (!em || !pw) { show('Enter your email and password.'); return; }
    $('#go').disabled = true; show('');
    var r = await sb.auth.signInWithPassword({ email: em, password: pw });
    if (r.error || !r.data.session) { $('#go').disabled = false; backoff(); show(GENERIC); return; }
    $('#pw').value = ''; await afterPassword();
  };
  $('#f-code').onsubmit = async function (e) {
    e.preventDefault(); var code = $('#code').value.trim();
    if (!/^\d{6}$/.test(code)) { show('Enter the 6-digit code.'); return; }
    var lf = await sb.auth.mfa.listFactors(), f = lf.data && lf.data.totp && lf.data.totp[0];
    if (!f || !(await verify(f.id, code))) { show('That code was not accepted. Try the latest code.'); $('#code').value = ''; return; }
    await finish();
  };
  $('#f-enroll').onsubmit = async function (e) {
    e.preventDefault(); var code = $('#ecode').value.trim();
    if (!/^\d{6}$/.test(code)) { show('Enter the 6-digit code.'); return; }
    if (!(await verify(enrol, code))) { show('That code was not accepted. Try the latest code.'); $('#ecode').value = ''; return; }
    await finish();
  };
  $('#f-reset').onsubmit = async function (e) {
    e.preventDefault(); var em = $('#remail').value.trim();
    if (em) await sb.auth.resetPasswordForEmail(em, { redirectTo: location.origin + '/admin/reset' });
    show('If that email belongs to an administrator, a reset link has been sent.', true);
  };
  if (/expired=1/.test(location.search)) show('You were signed out after a period of inactivity.');
  sb.auth.getSession().then(async function (r) { if (r.data.session) { var c = await VP.ctx(); if (c) location.replace('/admin/dashboard'); } });
})();
