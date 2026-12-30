(() => {
  'use strict';
  const cloud = document.documentElement.dataset.edition === 'account';
  let database;
  function openDatabase() {
    if (database) return database;
    database = new Promise((resolve, reject) => {
      const request = indexedDB.open('zigkite-personal-workspace-v1', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('workspace');
      request.onerror = () => reject(new Error('Local storage is unavailable.'));
      request.onblocked = () => reject(new Error('Close another Zigkite tab and reload.'));
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
    });
    return database;
  }
  function rpc(method, ...args) {
    return new Promise((resolve, reject) => {
      if (!cloud || !window.google?.script?.run) return reject(new Error('Google sign-in is required.'));
      const runner = window.google.script.run.withSuccessHandler(resolve).withFailureHandler(reject);
      runner[method](...args);
    });
  }
  async function local(mode, known, items) {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('workspace', mode === 'read' ? 'readonly' : 'readwrite');
      const store = tx.objectStore('workspace');
      let answer;
      tx.onabort = tx.onerror = () => reject(new Error('Local save failed. Keep a backup.'));
      tx.oncomplete = () => resolve(answer);
      const query = store.get('current');
      query.onsuccess = () => {
        const record = query.result || {version:0, items:[]};
        if (mode === 'read') {
          answer = known === record.version ? {code:204} : {code:200, ...record, role:'owner'};
          return;
        }
        if (mode === 'write' && known !== record.version) {
          answer = {code:409};
          return;
        }
        if (mode === 'write' && new Blob([JSON.stringify(items)]).size > 6 * 1024 * 1024) {
          answer = {code:413};
          return;
        }
        const updated = {version:record.version + 1, items:mode === 'clear' ? [] : items};
        store.put(updated, 'current');
        answer = {code:200, version:updated.version};
      };
    });
  }
  function response(value) {
    if (!value || !Number.isInteger(value.code)) throw new Error('Unexpected workspace response.');
    return new Response(value.code === 204 ? null : JSON.stringify(value), {status:value.code});
  }
  window.ZigkiteStorage = Object.freeze({
    cloud, rpc,
    async read(version) { return response(cloud ? await rpc('loadBook', version) : await local('read',version)); },
    async write(version,items) { return response(cloud ? await rpc('saveBook',version,items) : await local('write',version,items)); },
    async clear() { return cloud ? rpc('closeTrial',true) : local('clear',0); }
  });
})();