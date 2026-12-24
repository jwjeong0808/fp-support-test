/* store.js — 이 브라우저 안에만 사건을 저장한다(IndexedDB). 서버로 보내지 않는다.
   IndexedDB를 쓸 수 없는 환경에서는 메모리에만 두고 경고한다. */
(function (global) {
  const DB_NAME = 'fp-support', DB_VER = 1, STORE = 'cases';
  let dbp = null, memory = null;

  function open() {
    if (dbp) return dbp;
    dbp = new Promise((resolve) => {
      if (!('indexedDB' in global)) { memory = new Map(); return resolve(null); }
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'caseId' });
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => { memory = new Map(); resolve(null); };
    });
    return dbp;
  }
  function tx(db, store, mode, fn) {
    return new Promise((resolve, reject) => {
      const t = db.transaction(store, mode), s = t.objectStore(store);
      const r = fn(s);
      t.oncomplete = () => resolve(r && 'result' in r ? r.result : undefined);
      t.onerror = () => reject(t.error);
    });
  }

  const Store = {
    get persistent() { return memory === null; },
    async list() {
      const db = await open();
      if (!db) return [...memory.entries()].filter(([k]) => !String(k).startsWith('__meta_')).map(([, v]) => v);   // 12.18. 메모리 저장 때 설정값(__meta_)이 사건 목록에 섞이던 문제 고침
      return tx(db, STORE, 'readonly', s => s.getAll());
    },
    async get(id) {
      const db = await open();
      if (!db) return memory.get(id) || null;
      return (await tx(db, STORE, 'readonly', s => s.get(id))) || null;
    },
    // 발생 경위도 보고서에 들어가므로 사건과 함께 저장하고, 사건 기록을 지울 때 함께 지운다(12.4. 변경)
    async put(c) {
      c.updatedAt = new Date().toISOString();
      const rec = structuredClone(c);
      const db = await open();
      if (!db) { memory.set(c.caseId, rec); return c; }
      await tx(db, STORE, 'readwrite', s => s.put(rec));
      return c;
    },
    async remove(id) {
      const db = await open();
      if (!db) { memory.delete(id); return; }
      await tx(db, STORE, 'readwrite', s => s.delete(id));
    },
    async getMeta(k) {
      const db = await open();
      if (!db) return memory.get('__meta_' + k);
      return tx(db, 'meta', 'readonly', s => s.get(k));
    },
    async setMeta(k, v) {
      const db = await open();
      if (!db) { memory.set('__meta_' + k, v); return; }
      await tx(db, 'meta', 'readwrite', s => s.put(v, k));
    },
  };
  global.Store = Store;
})(window);
