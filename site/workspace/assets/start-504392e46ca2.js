(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const storage = window.ZigkiteStorage;
  const card = $('enrollCard');
  const result = $('enrollMessage');
  let started = false;
  // A file that did not arrive must say so, with the way out beside it.
  function unloaded() {
    const account = document.documentElement.dataset.edition === 'account';
    $('cloudMessage').textContent = 'Could not load the editor. '+(account ? 'Open this page again' : 'Reload this page')+'; saved data is unchanged.';
    $('cloudNotice').classList.add('issue');
    $('cloudNotice').hidden = false;
    card.hidden = $('accountBar').hidden = true;
    // Inside Google's frame a reload can lose the page, so there the sentence is the way out.
    $('reload').hidden = account;
    $('reload').onclick = () => location.reload();
  }
  if (!storage || typeof ZigkiteDemand === 'undefined' || typeof ZigkiteQuotes === 'undefined') { unloaded(); return; }
  function startDesk(role) {
    if (started) return;
    started = true;
    $('productDesk').dataset.role = role;
    $('productDesk').hidden = false;
    $('accountBar').hidden = false;
    $('cloudNotice').hidden = false;
    card.hidden = true;
    const script = document.createElement('script');
    script.src = document.body.dataset.desk;
    script.integrity = document.body.dataset.integrity;
    script.crossOrigin = 'anonymous';
    script.onerror = unloaded;
    document.head.append(script);
  }
  const say = (text, bad=false) => {
    result.textContent = text;
    result.classList.toggle('bad',bad);
  };
  function showState(state) {
    if (!state || !state.state) throw new Error('Could not verify this account.');
    $('enrollButton').disabled = false;
    if (state.state === 'available') {
      say('You are signed in. Your 30 days start only when you accept below.');
      $('enrollForm').hidden = false;
      return;
    }
    if (state.state === 'closed' || state.state === 'full') {
      $('enrollForm').hidden = true;
      say(state.state === 'full' ? 'All ten places are taken. You can still use the workspace in this browser, without signing in.' : 'This trial was closed, and its products were removed.');
      return;
    }
    if (!['active','expired'].includes(state.state)) throw new Error('Unknown trial state.');
    const expiry = new Date(state.ends).toLocaleDateString('en-GB', {year:'numeric',month:'short',day:'numeric'});
    $('accessLabel').textContent = state.state === 'expired' ? 'Your 30 days ended on '+expiry : 'Free until '+expiry;
    $('expiryCard').hidden = state.state !== 'expired';
    startDesk(state.state === 'expired' ? 'read' : 'owner');
  }
  $('removeWorkspace').addEventListener('click', async event => {
    const btn = event.currentTarget;
    const prompt = storage.cloud ? 'Close this trial and delete the products saved for this Google account? This cannot be undone. Download a backup first.' : 'Erase Zigkite products saved in this browser? Download your backup first. Files you already saved are not erased.';
    if (!confirm(prompt)) return;
    btn.disabled = true;
    try {
      const answer = await storage.clear();
      if (answer.code !== 200) throw new Error();
      // On Apps Script, iframe location.reload() can lose the sandbox navigation. Return to an explicit closed state instead.
      if (storage.cloud) {
        document.body.replaceChildren($('closedCard').content.cloneNode(true));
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
  storage.rpc('getTrial').then(showState).catch(() => say('Google could not verify your account. Sign in and open this page again, or use the workspace in this browser.',true));
})();