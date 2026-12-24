/* usage.js — 이용 지표를 이 기기 안에서만 센다(12.7. 작업 C). 서버로 보내지 않고 화면에도 보이지 않는다.
   - 단계별 처음·마지막으로 연 시각, 도움말('?')·관계 법령·응대 문구 창을 연 횟수(항목 ID별), 한글 파일 내려받은 횟수, 고친 칸 수
   - PC: 사건(case.usage)에, 휴대폰: 장소 기록(record.usage)에 담고, 휴대폰 값은 PC가 현장 기록을 불러올 때 사건에 합쳐진다.
   - 사건 요약(작업 E)에만 들어간다. 업소명·개인정보·입력 글자는 세지 않는다. */
(function (g) {
  const blank = () => ({ steps: {}, opens: {}, downloads: {}, edits: {} });
  const fix = u => Object.assign(blank(), u || {});
  // 열어 본 항목의 ID: 가까운 data-fb(지식 데이터 ID) → 창 이름 → 제목 글자 앞부분
  function keyOf(el) {
    const fb = el.closest('[data-fb]'); if (fb) return fb.dataset.fb;
    if (el.dataset.sheet) return 'sheet:' + el.dataset.sheet;
    if (el.dataset.agopen) return 'sheet:' + el.dataset.agopen;
    const h = el.closest('h2,h3,h4,h5,label,summary,.card-h,.flow-h');
    return 'help:' + ((h && h.textContent) || el.getAttribute('aria-label') || '').replace(/[?\s]+/g, ' ').trim().slice(0, 24);
  }
  function Usage(get, save) {   // get(): 지표 객체를 담을 곳(없으면 null), save(): 저장
    const U = () => { const o = get(); if (!o) return null; o.usage = fix(o.usage); return o.usage; };
    const api = {
      step(name) { const u = U(); if (!u) return; const t = new Date().toISOString(), s = u.steps[name] = u.steps[name] || { first: t, last: t, n: 0 }; s.last = t; s.n++; save(); },
      open(key) { const u = U(); if (!u || !key) return; u.opens[key] = (u.opens[key] || 0) + 1; save(); },
      download(key) { const u = U(); if (!u) return; u.downloads[key] = (u.downloads[key] || 0) + 1; save(); },
      edit(key, n) { const u = U(); if (!u) return; u.edits[key] = n === undefined ? (u.edits[key] || 0) + 1 : n; save(); },
    };
    // 도움말·창·관계 법령 단추를 누르면 센다
    document.addEventListener('click', e => {
      const t = e.target.closest && e.target.closest('.qhelp, [data-sheet], [data-agopen], [data-law-url], .law-chip, [data-script]');
      if (t) api.open(keyOf(t));
    }, true);
    return api;
  }
  g.Usage = Usage; g.Usage.blank = blank;
})(window);
