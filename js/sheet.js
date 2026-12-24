/* sheet.js — 휴대폰 아래에서 올라오는 창(.sheet)의 접근성·조작
   - 열리면 창 안으로 초점 이동, Tab은 창 안에서만 돎, 닫히면 연 단추로 초점을 되돌림
   - Esc·휴대폰 뒤로 가기로 닫힘(배경 #sheet-bg를 누른 것과 같음)
   각 화면의 열기·닫기 코드(.open 클래스)는 그대로 두고, 클래스 변화를 지켜본다 */
(function () {
  const bg = document.getElementById('sheet-bg');
  if (!bg) return;
  const FOCUS = 'button:not([disabled]),a[href],input:not([disabled]),select,textarea,summary,[tabindex]:not([tabindex="-1"])';
  const openOne = () => document.querySelector('.sheet.open');
  let opener = null, pushed = false, fromPop = false;
  document.querySelectorAll('.sheet').forEach(s => {
    s.setAttribute('aria-modal', 'true'); if (!s.hasAttribute('tabindex')) s.tabIndex = -1;
    const h = s.querySelector('h2, h3'); if (h && !s.getAttribute('aria-label')) { h.id = h.id || s.id + '-h'; s.setAttribute('aria-labelledby', h.id); }
  });
  // 누른 단추를 기억해 두었다가 닫힐 때 초점을 돌려줌
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.sheet')) opener = e.target.closest(FOCUS) || opener; }, true);
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('.sheet')) opener = e.target; }, true);
  new MutationObserver(() => {
    const s = openOne();
    if (s) {
      if (!s.contains(document.activeElement)) { const f = s.querySelector(FOCUS); (f || s).focus({ preventScroll: true }); }
      if (!pushed) { history.pushState({ fpSheet: 1 }, ''); pushed = true; }
    } else if (opener && document.contains(opener)) { opener.focus({ preventScroll: true }); }
    fromPop = false;
  }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
  window.addEventListener('popstate', () => {
    if (!pushed) return;
    pushed = false;
    if (openOne()) { fromPop = true; bg.click(); }
    else history.back();   // 창을 손으로 닫은 뒤 남은 기록 한 칸은 건너뜀
  });
  document.addEventListener('keydown', e => {
    const s = openOne(); if (!s) return;
    if (e.key === 'Escape') { e.preventDefault(); bg.click(); return; }
    if (e.key !== 'Tab') return;
    const f = [...s.querySelectorAll(FOCUS)].filter(x => x.offsetParent !== null);
    if (!f.length) { e.preventDefault(); return; }
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
})();
