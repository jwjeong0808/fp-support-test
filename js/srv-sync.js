/* srv-sync.js — 시험 서버(Supabase) 연결: 로그인, 사건·현장 기록을 서버에 저장(2026.12.24., 시험판 전용)
   - 가상 사건만. 실제 사건·개인정보·업소명 입력 금지
   - 화면 코드는 그대로 두고 저장 통로만 감쌈: Store(사건, IndexedDB)와 현장 기록(localStorage fp-m:사건:장소)
   - 기기에 먼저 저장 → 서버에 올림. 못 올린 것은 다음에 열 때 올림. 창으로 돌아올 때 다른 기기 변경을 받음
   - 서버 표: public.fp_docs(owner, doc_id, kind, body, at). 본인 자료만 읽고 씀(행 단위 보안)
   - 시연판 js/art-sync.js(아티팩트 저장소용)와 같은 규칙. 시범사업 때 업체 서버 API로 바꿀 자리 */
(function () {
  if (window.parent !== window || !window.Store) return;   // 바깥 화면(index.html)에서만. 현장 화면(iframe) 기록은 storage 이벤트로 받음
  const CFG = window.FP_SRV || {};
  const S = window.Store, raw = { list: S.list.bind(S), get: S.get.bind(S), put: S.put.bind(S), remove: S.remove.bind(S) };
  const REC = /^fp-m:/;
  const cId = id => 'c_' + id, rId = k => 'r_' + k;
  const ls = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 무시 */ } } };
  const pending = new Set(ls.get('fp-sync:pending', [])), known = new Set(ls.get('fp-sync:known', []));
  const keep = () => { ls.set('fp-sync:pending', [...pending]); ls.set('fp-sync:known', [...known]); };
  const say = t => { try { (window.toast || console.log)(t); } catch (e) { /* 무시 */ } };
  let sb = null, uid = null, online = false, ready;
  const T = 'fp_docs';

  // ---------- 머리줄 표시 ----------
  function badge(state, mail) {
    const u = document.querySelector('.hp-user'); if (!u) return;
    u.textContent = matchMedia('(max-width: 600px)').matches ? '시험 서버' : '시험 서버 · 실제 사건 입력 금지'; u.title = '시험 서버입니다. 가상 사건만 입력하고 실제 사건은 입력하지 마십시오.';
    let b = document.getElementById('sync-badge');
    if (!b) { b = document.createElement('span'); b.id = 'sync-badge'; b.className = 'hp-user'; u.after(b); }
    b.textContent = { on: '서버 저장', off: '이 기기만', wait: '로그인 필요' }[state];
    b.title = state === 'on' ? `${mail || ''} 계정으로 서버에 저장합니다. 다른 기기에서 같은 계정으로 로그인하면 같은 사건이 보입니다.`
      : state === 'off' ? '서버에 연결하지 못해 이 기기에만 저장합니다. 연결되면 다음에 열 때 올립니다.' : '';
  }
  function hookLogout() {
    const etc = document.querySelector('.hp-etc'); if (!etc) return;
    const lo = [...etc.querySelectorAll('span')].find(s => s.textContent.trim() === 'LOGOUT'); if (!lo || lo.dataset.wired) return;
    lo.dataset.wired = '1'; lo.style.cursor = 'pointer'; lo.setAttribute('role', 'button'); lo.tabIndex = 0;
    lo.addEventListener('click', logout);
  }

  // ---------- 로그인 창 ----------
  function loginBox() {
    return new Promise(resolve => {
      const d = document.createElement('dialog'); d.id = 'srv-login'; d.className = 'srv-login';
      d.innerHTML = `<form method="dialog" class="srv-f">
        <h2>식중독 대응 지원 · 시험 서버</h2>
        <p class="small muted">지원단이 추가한 계정만 로그인할 수 있습니다. 가상 사건만 입력하십시오.</p>
        <label>이메일<input type="email" id="srv-mail" autocomplete="username" required></label>
        <label>비밀번호<input type="password" id="srv-pw" autocomplete="current-password" required></label>
        <p class="srv-err" id="srv-err" role="alert"></p>
        <div class="srv-act"><button type="button" class="btn btn-ghost" id="srv-skip">로그인 없이(이 기기만)</button><button class="btn btn-primary" id="srv-go">로그인</button></div>
      </form>`;
      document.body.appendChild(d);
      d.addEventListener('cancel', e => e.preventDefault());
      d.querySelector('#srv-skip').addEventListener('click', () => { d.close(); d.remove(); resolve(null); });
      d.querySelector('form').addEventListener('submit', async e => {
        e.preventDefault();
        const err = d.querySelector('#srv-err'), go = d.querySelector('#srv-go'); err.textContent = ''; go.disabled = true;
        try {
          const { data, error } = await sb.auth.signInWithPassword({ email: d.querySelector('#srv-mail').value.trim(), password: d.querySelector('#srv-pw').value });
          if (error) throw error;
          d.close(); d.remove(); resolve(data.session);
        } catch (x) { err.textContent = /Invalid login/i.test(x.message || '') ? '이메일 또는 비밀번호가 맞지 않습니다' : '로그인하지 못했습니다. 연결을 확인하고 다시 시도하십시오'; go.disabled = false; }
      });
      d.showModal(); setTimeout(() => d.querySelector('#srv-mail').focus(), 0);
    });
  }

  // ---------- 기기 자료 지우기(로그아웃·계정 바뀜) ----------
  async function clearLocal() {
    for (const c of await raw.list()) await raw.remove(c.caseId);
    const ks = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (REC.test(k) || /^fp-sync:/.test(k)) ks.push(k); }
    ks.forEach(k => localStorage.removeItem(k)); pending.clear(); known.clear();
    try { await S.setMeta('lastCase', null); } catch (e) { /* 무시 */ }
  }
  async function logout() {
    if (!sb) return;
    if (pending.size && !confirm('아직 서버에 올리지 못한 기록이 있습니다. 로그아웃하면 이 기기에서 지워집니다. 계속할까요?')) return;
    try { await sb.auth.signOut(); } catch (e) { /* 무시 */ }
    await clearLocal(); localStorage.removeItem('fp-srv-uid'); location.reload();
  }

  // ---------- 기기 → 서버 ----------
  async function push(id, kind, body, at) {
    if (!online) { pending.add(id); keep(); return; }
    try {
      const { error } = await sb.from(T).upsert({ owner: uid, doc_id: id, kind, body, at: at || '' }, { onConflict: 'owner,doc_id' });
      if (error) throw error; pending.delete(id); known.add(id);
    } catch (e) { pending.add(id); }
    keep();
  }
  async function drop(id) {
    known.delete(id); pending.delete(id); keep();
    if (online) { try { await sb.from(T).delete().eq('doc_id', id); } catch (e) { /* 다음에 */ } }
  }
  const pushCase = c => push(cId(c.caseId), 'case', { c: JSON.parse(JSON.stringify(c)) }, c.updatedAt);
  const pushRec = k => { const at = new Date().toISOString(); ls.set('fp-sync:at:' + k, at); return push(rId(k), 'rec', { k, v: localStorage.getItem(k) }, at); };

  S.put = async c => { const r = await raw.put(c); pushCase(c); return r; };
  S.remove = async id => { await raw.remove(id); drop(cId(id)); };
  S.list = async () => { await ready; return raw.list(); };
  S.get = async id => { await ready; return raw.get(id); };
  if (window.FpRecord) { const R = FpRecord, sv = R.save; R.save = (c, pl, d) => { const ok = sv(c, pl, d); if (ok) pushRec(R.KEY(c, pl)); return ok; }; }
  addEventListener('storage', e => { if (e.key && REC.test(e.key) && e.newValue !== null) pushRec(e.key); });

  // ---------- 서버 → 기기 ----------
  // 서버에서 받은 사건은 고친 시각을 그대로 두고 기기에 씀(Store.put은 시각을 지금으로 바꾸므로 IndexedDB에 직접)
  function putKeep(c) {
    return new Promise(res => {
      try {
        const q = indexedDB.open('fp-support', 1);
        q.onsuccess = () => { try { const t = q.result.transaction('cases', 'readwrite'); t.objectStore('cases').put(structuredClone(c)); t.oncomplete = () => res(); t.onerror = () => res(); } catch (e) { res(); } };
        q.onerror = () => res();
      } catch (e) { res(); }
    });
  }
  async function pull(first) {
    const { data, error } = await sb.from(T).select('doc_id,kind,body,at'); if (error) throw error;
    const seen = new Set(); let changed = false, curHit = false;
    const curId = window.CaseAPI && CaseAPI.cur ? CaseAPI.cur.caseId : null;
    for (const x of data) {
      seen.add(x.doc_id); known.add(x.doc_id);
      if (pending.has(x.doc_id)) continue;   // 이 기기에서 고친 뒤 못 올린 것이 우선
      if (x.kind === 'case' && x.body && x.body.c && x.body.c.caseId) {
        const c = x.body.c, loc = await raw.get(c.caseId);
        if (!loc || String(x.at) > String(loc.updatedAt || '')) { await putKeep(c); changed = true; if (c.caseId === curId) curHit = true; }
        else if (first && String(x.at) < String(loc.updatedAt || '')) pushCase(loc);
      } else if (x.kind === 'rec' && x.body && REC.test(x.body.k || '')) {
        const k = x.body.k, at = ls.get('fp-sync:at:' + k, '');
        if (localStorage.getItem(k) !== x.body.v && String(x.at) > String(at)) { try { localStorage.setItem(k, x.body.v); } catch (e) { /* 무시 */ } ls.set('fp-sync:at:' + k, x.at); changed = true; }
      }
    }
    // 서버에 없는 것: 예전에 맞춘 적이 있으면 다른 기기에서 지운 것 → 기기에서도 지움. 처음 보는 것은 올림
    for (const c of await raw.list()) {
      const id = cId(c.caseId); if (seen.has(id)) continue;
      if (known.has(id) && !pending.has(id)) { await raw.remove(c.caseId); known.delete(id); changed = true; } else if (first || pending.has(id)) pushCase(c);
    }
    if (first) for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!REC.test(k)) continue; const id = rId(k); if (!seen.has(id) && !(known.has(id) && !pending.has(id))) pushRec(k); }
    for (const id of [...pending]) if (id.startsWith('r_') && !seen.has(id)) { const k = id.slice(2); if (localStorage.getItem(k) !== null) pushRec(k); }
    keep();
    return { changed, curHit };
  }
  async function refresh() {
    if (!online) return;
    try {
      const r = await pull(false); if (!r.changed) return;
      if (r.curHit && window.CaseAPI && CaseAPI.cur) await CaseAPI.open(CaseAPI.cur.caseId);
      try { if (typeof renderCaseList === 'function' && !document.getElementById('pl').hidden) renderCaseList(); } catch (e) { /* 무시 */ }
      say('다른 기기에서 바뀐 내용을 반영했습니다');
    } catch (e) { /* 다음에 */ }
  }

  // ---------- 시작 ----------
  ready = (async () => {
    hookLogout();
    if (!CFG.url || !CFG.key || !window.supabase) { badge('off'); return; }
    sb = supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, storageKey: 'fp-srv-auth', autoRefreshToken: true } });
    let s = null;
    try { s = (await sb.auth.getSession()).data.session; } catch (e) { s = null; }
    if (!s) { badge('wait'); s = await loginBox(); }
    if (!s) { badge('off'); return; }
    uid = s.user.id;
    const last = localStorage.getItem('fp-srv-uid');
    if (last && last !== uid) await clearLocal();   // 다른 계정이 쓰던 기기: 앞 사람 자료를 올리지 않음
    localStorage.setItem('fp-srv-uid', uid);
    try {
      online = true;
      const r = await pull(true);
      badge('on', s.user.email);
      if (r.changed) say('서버의 사건을 불러왔습니다');
    } catch (e) { online = false; badge('off'); }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });
    setInterval(refresh, 60000);
  })();
})();
