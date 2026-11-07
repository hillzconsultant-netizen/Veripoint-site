(function () {
  var sb = VP.sb, $ = VP.$, ready = false;
  function msg(m, ok) { var e = $('#msg'); e.textContent = m || ''; e.className = 'msg' + (ok ? ' ok' : ''); }
  function open() { if (ready) return; ready = true; $('#sub').textContent = 'Enter and confirm your new password.'; $('#f').hidden = false; }
  sb.auth.onAuthStateChange(function (ev) { if (ev === 'PASSWORD_RECOVERY') open(); });
  setTimeout(function () { if (!ready) $('#sub').textContent = 'This reset link is invalid or has expired. Request a new one from the sign-in page.'; }, 2500);
  $('#f').onsubmit = async function (e) {
    e.preventDefault(); var a = $('#p1').value, b = $('#p2').value;
    if (a.length < 12) { msg('Use at least 12 characters.'); return; }
    if (a !== b) { msg('The two passwords do not match.'); return; }
    var r = await sb.auth.updateUser({ password: a });
    if (r.error) { msg('Could not change the password. If this keeps happening, ask the Super Admin to reset it.'); return; }
    msg('Password changed. Redirecting to sign-in…', true);
    await sb.auth.signOut(); try { sessionStorage.clear(); } catch (_) {}
    setTimeout(function () { location.replace('/admin/login'); }, 1500);
  };
})();
