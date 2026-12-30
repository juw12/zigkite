// Whoever saved an order in this browser gets the way back to it instead of the introduction. Nothing is sent or changed.
(async () => {
  'use strict';
  const name = 'zigkite-personal-workspace-v1';
  // Ask first: opening a database that is not there would leave an empty one behind.
  if (!(await indexedDB.databases()).some(entry => entry.name === name)) return;
  const book = await new Promise((resolve, reject) => {
    const request = indexedDB.open(name);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      try {
        const query = db.transaction('workspace').objectStore('workspace').get('current');
        query.onsuccess = () => resolve(query.result);
        query.onerror = () => reject(query.error);
      } catch (error) {
        reject(error);
      }
      db.close(); // waits for the reading to end
    };
  });
  const orders = (book?.items || []).map(item => item.name);
  if (!orders.length) return;
  const link = document.createElement('a');
  link.href = '/workspace/';
  link.textContent = orders.length > 1 ? 'Open your orders' : 'Open it';
  document.getElementById('intro').replaceChildren(
    `Welcome back. You saved ${orders.at(-1)}${orders.length > 1 ? ` and ${orders.length - 1} more` : ''} in this browser. `, link);
})().catch(() => {}); // a private window or an old browser keeps the introduction
