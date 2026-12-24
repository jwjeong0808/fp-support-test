/* ui.js — 공통 화면 보조(2026.12.8. UI/UX 개편). PC·휴대폰 모두 불러옴
   - 칩(법령·지침): 출처가 길어 말줄임되면 전체 글을 툴팁(title)으로, 화면 읽기 프로그램용 이름(aria-label)도 붙임
   - 복사 단추: 클립보드 복사 결과를 버튼 글자로 잠깐 표시(알림 창 없이) */
(function () {
  const fix = root => {
    root.querySelectorAll('.chip:not([data-ui])').forEach(c => {
      c.dataset.ui = '1'; const t = c.textContent.replace(/\s+/g, ' ').trim();
      const i = (c.querySelector('i') || {}).textContent || '', s = t.slice(i.length).trim();
      if (!c.title) c.title = (i ? i + ' ' : '') + s + (c.matches('button, a, .chip-guide, .chip-law') ? ' · 누르면 원문' : '');
      if (!c.getAttribute('aria-label')) c.setAttribute('aria-label', c.title);
    });
  };
  // 묶음 머리줄의 출처 단추(.src '지침 p.53')도 칩과 같은 모양: 유형 칸 + 출처 칸으로 나눔(동작은 그대로)
  const srcFix = root => root.querySelectorAll('.src:not([data-ui])').forEach(el => {
    el.dataset.ui = '1'; if (el.children.length) return; const m = el.textContent.trim().match(/^(지침|법령|매뉴얼|고시)\s+(.+)$/); if (!m) return;
    el.title = el.textContent.trim(); el.innerHTML = `<i>${m[1]}</i><span>${m[2]}</span>`; el.classList.add('chip-like');
  });
  const fix0 = fix; const fixAll = root => { fix0(root); srcFix(root); };
  const run = () => { fixAll(document); new MutationObserver(ms => { for (const m of ms) m.addedNodes.forEach(n => { if (n.nodeType === 1) fixAll(n.matches && n.matches('.chip') ? n.parentNode || n : n); }); }).observe(document.body, { childList: true, subtree: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  // 복사 결과: 단추 글자를 '복사됨'으로 1.5초
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-copy], [data-copy-script], [data-copy-ax]'); if (!b || b.disabled) return;
    const t0 = b.dataset.label0 || b.textContent; b.dataset.label0 = t0;
    setTimeout(() => { b.textContent = '복사됨'; b.setAttribute('aria-live', 'polite'); setTimeout(() => { b.textContent = t0; }, 1500); }, 0);
  });
})();
