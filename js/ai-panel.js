/* ai-panel.js — PC 오른쪽 'AI 질의응답' 창(12.22. 범위 변경: 지침·법령·질의회신 근거 챗봇)
   - 시연판은 생성형 AI가 아님: js/qa-demo.js의 예시 답변 9개를 질문 낱말로 골라 보여 줌. 없으면 '근거를 찾지 못했습니다'
   - 화면: 사이버범죄 신고시스템 챗봇(분야 카드 → 자주 묻는 질문 → 답변·바로가기·다른 질문)과
     온고지신 답변(요약 → 과거 회신 안내 → 근거 질의회신 목록 → 참고용 안내 → 만족도) 구성을 참고
   - 12.22. 삭제: 글에서 사건 정보 채우기, 사전 브리핑 질문 답변, 빠진 정보 묻기(챗봇 범위 밖)
   - 대화는 저장하지 않음. 답변 평가만 이 PC에 저장(시연). 개인정보·업소명은 넣지 않도록 안내
   - 왼쪽 아이콘 줄·하위 메뉴 연결도 여기서 함 */
(function (g) {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const KB = g.KB, M = g.CaseModel, API = () => g.CaseAPI, cur = () => (g.CaseAPI && g.CaseAPI.cur) || null;
  const body = $('#ai-body'); if (!body) return;
  const guide = t => `<span class="chip chip-guide"><i>지침</i><span>${esc(t)}</span></span>`;
  const law = t => `<span class="chip chip-law"><i>법령</i><span>${esc(t)}</span></span>`;
  const stat = t => `<span class="chip chip-stat" style="background:#ECFDF3;color:#166534;border:1px solid #BBF7D0;border-radius:999px;padding:0 8px;font-size:11.5px">${esc(t)}</span>`;

  // ---------- 왼쪽 메뉴(업무 단계 하나로 통합: 출동 전 3단계 · 보고서 3단계) ----------
  const tab = id => { const pn = document.getElementById(id); if (pn && pn.hidden && typeof window.show === 'function') (window.enterPanel || window.show)(id); };   // 12.18. 메뉴 제목은 사건 조회로 가므로, 세부 단계는 그 단계 화면으로 바로
  const sub = k => { tab('p1'); if (g.pcSub) g.pcSub(k); };
  const WIDE = () => !document.body.classList.contains('hp') && innerWidth >= 1600;   // 이보다 좁으면 AI 창은 본문 위에 겹쳐 열림(본문 폭 유지). 12.22. 홈페이지 탑재형(body.hp)은 늘 오른쪽 아래 떠 있는 창
  function nav() {
    const p = (($('.pc-tab[aria-selected="true"]') || {}).dataset || {}).tab || 'p1';
    $$('.rd-grp').forEach(gp => gp.classList.toggle('is-on', !!gp.querySelector(`.pc-tab[data-tab="${p}"]`)));
    if (innerWidth <= 860) { const c = $('.rd-grp.is-on [aria-selected="true"], .rd-grp.is-on .cur'); const bar = $('#rd-nav'); if (c && bar) bar.scrollLeft = Math.max(0, c.offsetLeft - 40); }   // 12.22. 좁은 폭: 지금 단계가 보이게
    if (p !== lastTab) { lastTab = p; if (!userAi) setAi(false); }   // 12.22. 사건 단계와 무관한 질의응답이라 저절로 열지 않음
  }
  let lastTab = '', userAi = false;
  function setAi(on) { document.body.classList.toggle('ai-off', !on); document.body.classList.toggle('ai-over', on && !WIDE()); const t = $('#ai-toggle'); if (t) t.setAttribute('aria-pressed', on); if (on) setTimeout(() => { const ta = $('#ai-text'); if (ta && !WIDE()) ta.focus(); }, 0); }
  // 다른 단계의 메뉴를 누르면 먼저 그 단계로 옮긴 뒤 원래 동작(서브탭·스크롤)이 이어지게 함
  document.addEventListener('click', e => {
    if (e.target.closest('#sub-tabs [data-sub-go]')) tab('p1');
    if (e.target.closest('#steps [data-go]')) tab('p3');
  }, true);
  document.addEventListener('click', e => {
    if (e.target.closest('#ai-toggle')) { userAi = true; setAi(document.body.classList.contains('ai-off')); }
    if (e.target.closest('#ai-close')) { userAi = true; setAi(false); }
    setTimeout(nav, 0);
  });
  // 12.22. 이용 안내(온고지신 방식, 사용자 결정): AI 안내를 그날 처음 쓸 때 한 번 띄우고 확인을 받음. 날짜가 바뀌거나 안내 문구 판이 바뀌면 다시
  //  문구는 12.2. 법령 자문 결정 1(업무 편의 인용·법적 효력 없음·원문 확인). 시연판은 이 PC 브라우저에 날짜만 저장(서버 구축 후 계정별 확인 일시)
  const NOTICE_V = '2026-12-22', NK = 'fp-ai-notice';
  const today = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
  const noticed = () => { try { return localStorage.getItem(NK) === today() + '|' + NOTICE_V; } catch (e) { return !!g.__fpNoticed; } };
  function showNotice(after) {
    let dlg = $('#ai-notice');
    if (!dlg) {
      dlg = document.createElement('dialog'); dlg.id = 'ai-notice'; dlg.className = 'ai-notice'; dlg.setAttribute('aria-labelledby', 'ai-notice-h');
      dlg.innerHTML = `<form method="dialog">
        <div class="an-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3l8 4v5c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V7l8-4z"/><path d="M12 8v5M12 16h.01"/></svg></div>
        <h2 id="ai-notice-h">AI 질의응답 이용 안내</h2>
        <p>이 기능은 <b>「식중독 표준업무 지침」, 관계 법령, 식약처·경기도 질의회신</b> 자료를 바탕으로 비슷한 근거를 찾아 답변합니다.</p>
        <p class="an-warn">답변은 업무 편의를 위한 참고 정보이며 <b>법적 효력이 없습니다.</b> 법령은 원문을, 질의회신은 회신 당시 기준임을 확인하신 뒤 판단해 주세요.</p>
        <p class="an-pii">개인정보와 업소명은 입력하지 마세요.</p>
        <div class="an-act"><label><input type="checkbox" id="ai-notice-ok"> 유의사항을 확인했습니다</label><button class="btn btn-primary" type="submit" id="ai-notice-go" disabled>확인</button></div>
      </form>`;
      document.body.appendChild(dlg);
      $('#ai-notice-ok').addEventListener('change', e => { $('#ai-notice-go').disabled = !e.target.checked; });
      dlg.addEventListener('cancel', e => e.preventDefault());   // Esc로 닫지 않음(확인해야 닫힘)
      dlg.addEventListener('close', () => { if (!$('#ai-notice-ok').checked) return; try { localStorage.setItem(NK, today() + '|' + NOTICE_V); } catch (e) { g.__fpNoticed = true; }
        const f = dlg._after; dlg._after = null; if (f) f(); });
    }
    $('#ai-notice-ok').checked = false; $('#ai-notice-go').disabled = true; dlg._after = after;
    if (!dlg.open) { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); }
  }
  g.AiNotice = { show: showNotice, ok: noticed };
  // AI 안내를 직접 열거나 창 안에서 쓰려 할 때 확인 전이면 먼저 안내(자동으로 열린 창은 그대로 두고, 쓰기 시작할 때 띄움)
  document.addEventListener('click', e => {
    if (noticed()) return;
    const tog = e.target.closest('#ai-toggle'), inside = e.target.closest('#ai-panel') && !e.target.closest('#ai-close');
    if (tog && !document.body.classList.contains('ai-off')) return;   // 닫을 때는 띄우지 않음
    if (!tog && !inside) return;
    if (inside) { e.preventDefault(); e.stopImmediatePropagation(); showNotice(() => { const t = $('#ai-text'); if (t) t.focus(); }); return; }
    setTimeout(() => showNotice(), 0);
  }, true);
  // 창이 열리며 입력칸에 저절로 커서가 가는 경우는 띄우지 않고, 글자를 치기 시작하면 띄움
  document.addEventListener('keydown', e => { if (noticed() || e.key === 'Tab' || !(e.target.closest && e.target.closest('#ai-form'))) return; e.preventDefault(); e.target.blur(); showNotice(() => { const t = $('#ai-text'); if (t) t.focus(); }); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('ai-over') && !($('#ai-notice') || {}).open) { setAi(false); const t = $('#ai-toggle'); if (t) t.focus(); } });
  addEventListener('resize', () => { if (!document.body.classList.contains('ai-off')) setAi(true); });

  // ---------- 대화(12.22. 질의응답) ----------
  const D = g.QA_DEMO || { QA: {}, CATS: [], A: [] };
  const ICO = {
    hand: '<path d="M8 21h8a3 3 0 0 0 3-3v-6a1.5 1.5 0 0 0-3 0V6.5a1.5 1.5 0 0 0-3 0V5a1.5 1.5 0 0 0-3 0v1.5a1.5 1.5 0 0 0-3 0V14l-1.6-1.6a1.4 1.4 0 0 0-2 2L8 21z"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01"/>',
    gavel: '<path d="M14 4l6 6M11 7l6 6M8 10l6 6"/><path d="M12.5 5.5l-7 7M4 21h10"/>',
    clip: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4h6v3H9zM9 11h6M9 15h4"/>',
    flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/><path d="M7.5 15h9"/>',
    up: '<path d="M7 11V20H4V11zM7 11l4-8a2 2 0 0 1 2 2v4h5a2 2 0 0 1 2 2l-1.5 7a2 2 0 0 1-2 1.5H7"/>',
    down: '<path d="M7 13V4H4v9zM7 13l4 8a2 2 0 0 0 2-2v-4h5a2 2 0 0 0 2-2l-1.5-7A2 2 0 0 0 16.5 4H7"/>',
    home: '<path d="M4 11l8-7 8 7M6 9.5V20h12V9.5"/>'
  };
  const svg = k => `<svg class="ai-ico" viewBox="0 0 24 24" aria-hidden="true">${ICO[k] || ''}</svg>`;
  const scroll = () => { body.scrollTop = body.scrollHeight; };
  const me = t => { body.insertAdjacentHTML('beforeend', `<div class="ai-me">${esc(t)}</div>`); scroll(); };
  const say = h => { body.insertAdjacentHTML('beforeend', `<div class="ai-msg">${h}</div>`); scroll(); };
  const qBtns = L => `<div class="ai-faq">${L.map(a => `<button type="button" data-ai-a="${a.id}">${esc(a.q)}</button>`).join('')}</div>`;
  function hello() {
    const d = new Date(), W = '일월화수목금토';
    body.innerHTML = `<p class="ai-date">${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${W[d.getDay()]}요일</p>`
      + `<div class="ai-msg ai-hi"><p><b>무엇이 궁금하신가요?</b></p><p>분야를 고르거나 아래에 직접 질문해 주세요.</p>`
      + `<div class="ai-cats">${D.CATS.map(c => `<button type="button" class="ai-cat" data-ai-cat="${c.id}">${svg(c.ico)}<b>${esc(c.t)}</b><span>${esc(c.d)}</span></button>`).join('')}</div></div>`;
    $('#ai-sugg').innerHTML = '';
  }
  function showCat(id) {
    const c = D.CATS.find(x => x.id === id); if (!c) return; me(c.t);
    say(`<p><b>${esc(c.t)}</b>에서 자주 묻는 질문입니다.</p>${qBtns(D.A.filter(a => a.cat === id))}<p class="ai-sub">목록에 없으면 아래에 직접 질문해 주세요.</p>`);
  }
  // 근거 한 줄: 질의회신은 펼치면 질의·회신 원문, 법령·지침은 칩(누르면 원문)
  function refHTML(r) {
    if (r[0] === 'qa') { const x = D.QA[r[1]]; if (!x) return '';
      return `<details class="ai-src"><summary><span class="ai-k k-qa">질의회신</span><span class="ai-st">${esc(x.q)}</span><span class="ai-meta">${esc(x.org)} · ${esc(x.date)}</span></summary>`
        + `<div class="ai-src-b"><p class="ai-src-doc">${esc(x.doc)}</p><p class="ai-src-h">질의</p><p>${esc(x.q)}</p><p class="ai-src-h">회신</p>${x.a.map(p => `<p>${esc(p)}</p>`).join('')}</div></details>`; }
    if (r[0] === 'adv') return '';   // 12.23. 법령 자문 출처는 화면에 보이지 않음(내부 정확성 판단용, 사용자 결정)
    const chip = r[0] === 'law' ? law(r[1]) : guide(r[1]);
    return `<div class="ai-src ai-src-l">${chip}<span class="ai-st">${esc(r[2] || '')}</span></div>`;
  }
  function answerOf(a) {
    const nQa = a.refs.filter(r => r[0] === 'qa').length, hasJud = a.refs.some(r => r[0] === 'qa' && (D.QA[r[1]] || { a: [] }).a.join(' ').includes('지자체에서 판단'));
    const rel = D.A.filter(x => x.cat === a.cat && x.id !== a.id).slice(0, 2);
    say(`<p class="ai-lead"><span class="ai-tag-ex">예시 답변</span> 관련 근거 ${a.refs.length}건을 찾았습니다.</p>`
      + `<div class="ai-sum"><p class="ai-sum-h">요약</p><ul>${a.sum.map(t => `<li>${t}</li>`).join('')}</ul></div>`
      + (nQa ? `<p class="ai-past">질의회신은 과거 회신으로 현행 법령과 다를 수 있습니다. 현행 조문을 확인해 주세요.${hasJud ? ' 회신에 \'해당 지자체에서 판단할 사항\'이라는 단서가 있습니다.' : ''}</p>` : '')
      + `<p class="ai-src-t">근거</p>${a.refs.map(refHTML).join('')}`
      + `<div class="ai-fb" data-fb-a="${a.id}"><span>도움이 되었나요?</span><button type="button" data-ai-fb="up" aria-label="도움이 됨">${svg('up')}</button><button type="button" data-ai-fb="down" aria-label="아쉬움">${svg('down')}</button></div>`
      + (rel.length ? `<p class="ai-sub">다른 질문</p>${qBtns(rel)}` : ''));
  }
  const norm = t => String(t).replace(/\s+/g, ' ').toLowerCase();
  function find(t) {
    const s = norm(t); let best = null, bs = 0;
    for (const a of D.A) { const sc = a.kw.reduce((n, k) => n + (s.includes(norm(k)) ? 1 : 0), 0); if (sc > bs) { bs = sc; best = a; } }
    return bs >= 2 ? best : null;
  }
  function send(t) {
    t = t.trim(); if (!t) return;
    if (t.length < 5) { say('<p>5자 이상 입력해 주세요. 구체적으로 질문할수록 정확합니다.</p>'); return; }
    me(t); const a = find(t);
    if (a) { answerOf(a); return; }
    say(`<p>자료에서 근거를 찾지 못했습니다. 지어서 답하지 않습니다.</p><p class="ai-sub">시연판은 예시 질문에만 답합니다. 분야를 골라 보세요.</p>`
      + `<div class="ai-faq ai-go">${D.CATS.map(c => `<button type="button" data-ai-cat="${c.id}">${esc(c.t)}</button>`).join('')}</div>`);
  }
  $('#ai-form').addEventListener('submit', e => { e.preventDefault(); const ta = $('#ai-text'); send(ta.value); ta.value = ''; });
  $('#ai-text').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#ai-form').requestSubmit(); } });
  const FBK = 'fp-ai-fb';
  document.addEventListener('click', e => {
    if (!e.target.closest('#ai-panel')) return;
    if (e.target.closest('#ai-home')) { hello(); return; }
    const c = e.target.closest('[data-ai-cat]'); if (c) { showCat(c.dataset.aiCat); return; }
    const q = e.target.closest('[data-ai-a]'); if (q) { const a = D.A.find(x => x.id === q.dataset.aiA); if (a) { me(a.q); answerOf(a); } return; }
    const f = e.target.closest('[data-ai-fb]'); if (f) {
      const box = f.closest('.ai-fb'); box.querySelectorAll('[data-ai-fb]').forEach(b => b.classList.toggle('on', b === f));
      if (!box.querySelector('textarea')) box.insertAdjacentHTML('beforeend', `<div class="ai-fb-in"><textarea maxlength="200" rows="2" placeholder="의견(선택, 200자까지)" aria-label="답변 평가 의견"></textarea><button type="button" data-ai-fb-send>보내기</button></div>`);
      box.dataset.v = f.dataset.aiFb; return; }
    const s = e.target.closest('[data-ai-fb-send]'); if (s) {
      const box = s.closest('.ai-fb'), memo = box.querySelector('textarea').value.trim();
      try { const L = JSON.parse(localStorage.getItem(FBK) || '[]'); L.push({ at: new Date().toISOString(), a: box.dataset.fbA, v: box.dataset.v || '', memo }); localStorage.setItem(FBK, JSON.stringify(L.slice(-200))); } catch (er) { /* 무시 */ }
      box.innerHTML = '<span>의견 고맙습니다.</span>'; if (g.toast) g.toast('답변 평가를 저장했습니다'); }
  });

  hello(); nav(); g.AiNav = nav;   // 12.22. 화면 전환(show)에서도 메뉴 강조를 맞춤
  g.AIPanel = { send, find, QA: D };
})(window);
