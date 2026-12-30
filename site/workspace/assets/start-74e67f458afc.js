(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const storage = window.ZigkiteStorage;
  const card = $('enrollCard');
  const result = $('enrollMessage');
  let started = false;
  function startDesk(role) {
    if (started) return;
    started = true;
    $('productDesk').dataset.role = role;
    $('accountBar').hidden = false;
    $('cloudNotice').hidden = false;
    card.hidden = true;
    const script = document.createElement('script');
    script.src = document.body.dataset.desk;
    script.integrity = document.body.dataset.integrity;
    script.crossOrigin = 'anonymous';
    script.onerror = () => { $('cloudMessage').textContent = 'Could not load the editor. Reload this page; saved data is unchanged.'; };
    document.head.append(script);
  }
  const say = (text, bad=false) => {
    result.textContent = text;
    result.classList.toggle('zk-error',bad);
  };
  function showState(state) {
    if (!state || !state.state) throw new Error('Could not verify this account.');
    $('enrollButton').disabled = false;
    if (state.state === 'available') {
      say('Sign-in verified. Your 30 days start only when you accept below.');
      $('enrollForm').hidden = false;
      return;
    }
    if (state.state === 'closed' || state.state === 'full') {
      $('enrollForm').hidden = true;
      say(state.state === 'full' ? 'All ten account places are allocated. The on-device workspace is still available.' : 'This trial was closed. Its saved workspace is no longer available.');
      return;
    }
    if (!['active','expired'].includes(state.state)) throw new Error('Unknown trial state.');
    const expiry = new Date(state.ends).toLocaleDateString(undefined, {year:'numeric',month:'short',day:'numeric',timeZone:'UTC'});
    $('accessLabel').textContent = state.state === 'expired' ? 'Trial ended · Export only' : 'Private trial · Until '+expiry+' UTC';
    $('expiryCard').hidden = state.state !== 'expired';
    startDesk(state.state === 'expired' ? 'read' : 'owner');
  }
  $('removeWorkspace').addEventListener('click', async event => {
    const btn = event.currentTarget;
    const prompt = storage.cloud ? 'Delete the stored project records for this Google account and permanently close its trial? Download your backup first.' : 'Erase Zigkite products saved in this browser? Download your backup first. Files you already saved are not erased.';
    if (!confirm(prompt)) return;
    btn.disabled = true;
    try {
      const answer = await storage.clear();
      if (answer.code !== 200) throw new Error();
      // On Apps Script, iframe location.reload() can lose the sandbox navigation. Return to an explicit closed state instead.
      if (storage.cloud) {
        document.body.replaceChildren();
        const note = document.createElement('p');
        note.textContent = 'Your trial is closed. Saved products for this account were removed. Downloaded copies stay with you.';
        document.body.append(note);
      } else location.reload();
    } catch {
      btn.disabled = false;
      $('deleteStatus').textContent = 'Could not complete the deletion. Reload to check.';
    }
  });
  if (!storage.cloud) { startDesk('owner'); return; }
  $('enrollForm').onsubmit = async event => {
    event.preventDefault();
    const accepted = $('acceptTrial').checked;
    if (!accepted) return;
    $('enrollButton').disabled = true;
    say('Opening your workspace…');
    try { showState(await storage.rpc('openTrial', true)); }
    catch { say('Could not start the trial. No charge was made. Reopen the page to check its status.',true); $('enrollButton').disabled = false; }
  };
  storage.rpc('getTrial').then(showState).catch(() => say('Google could not verify your account. Use the on-device workspace below, or sign in and reopen this page.',true));
})();