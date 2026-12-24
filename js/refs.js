/* refs.js — 근거 칩·출처 글자를 누르면 원문으로 연결(12.7.)
   - 지침·매뉴얼·고시: docs/ 안의 PDF를 그 쪽(인쇄 쪽 → PDF 쪽)으로 엶(오프라인에서도 열림)
   - 법령: 국가법령정보센터 현행 조문(조·별표)으로 엶(인터넷 필요)
   - 쪽 차이: 식중독 표준업무 지침 +8, 식품안전관리지침 +6, 환경조사 결과보고서 작성매뉴얼 +5, 고시 0 (12.7. 원본 PDF로 확인)
   - 법령 칩 중 조문 사본 창(data-lref·법령 시트)이 있는 것은 그 창을 그대로 엶(창 안에 현행 조문 단추) */
(function (g) {
  const DOCS = {
    G: { f: 'docs/guide-fp-2026.pdf', off: 8, n: '식중독 표준업무 지침(2026)' },
    F: { f: 'docs/guide-fsm-2026.pdf', off: 6, n: '2026년 식품안전관리지침' },
    M: { f: 'docs/manual-env-2024.pdf', off: 5, n: '환경조사 결과보고서 작성매뉴얼' },
    K: { f: 'docs/notice-2022-25.pdf', off: 0, n: '식중독 발생원인 조사절차에 관한 규정(고시 제2022-25호)' }
  };
  const LAW_URL = (name, art) => `https://www.law.go.kr/법령/${encodeURIComponent(name)}${art ? '/' + encodeURIComponent(art) : ''}`;
  const BYL = (nm, no) => `https://www.law.go.kr/LSW/lsBylInfoPLinkR.do?lsNm=${encodeURIComponent(nm)}&bylNo=${String(no).padStart(4, '0')}&bylBrNo=00&bylCls=BE&bylEfYdYn=Y`;
  const isLaw = t => /(^|\s|·)(법|식품위생법|시행규칙|시행령|축산물 ?위생관리법|행정조사기본법|행정절차법|감염병|학교급식법)\s*(제\s*\d+조|\[별표|시행)|\[별표\s*\d+\]|제\d+조(의\d+)?(제\d+항)?/.test(t) && !/^p\.|지침 p\./.test(t.trim());
  // 글자 → { url, label }
  function resolve(text, forceLaw) {
    const t = String(text || '').replace(/\s+/g, ' ').trim(); if (!t) return null;
    if (forceLaw || (isLaw(t) && !/p\.\d/.test(t))) {
      const nm = /축산물/.test(t) ? '축산물 위생관리법' : /행정조사기본법/.test(t) ? '행정조사기본법' : /행정절차법/.test(t) ? '행정절차법' : /학교급식법 ?시행규칙/.test(t) ? '학교급식법 시행규칙' : /학교급식법/.test(t) ? '학교급식법' : /감염병/.test(t) ? '감염병의 예방 및 관리에 관한 법률'
        : /시행규칙/.test(t) ? '식품위생법 시행규칙' : /시행령/.test(t) ? '식품위생법 시행령' : '식품위생법';
      const b = t.match(/\[별표\s*(\d+)\]/); if (b) return { url: BYL(nm, b[1]), label: `${nm} [별표 ${b[1]}]` };
      const a = t.match(/제\s*(\d+)조(의\s*\d+)?/); if (a) { const art = `제${a[1]}조${a[2] ? a[2].replace(/\s/g, '') : ''}`; return { url: LAW_URL(nm.replace(/\s/g, ''), art), label: `${nm} ${art}` }; }
      return { url: LAW_URL(nm.replace(/\s/g, '')), label: nm };
    }
    const d = /고시/.test(t) ? DOCS.K : /식품안전관리지침/.test(t) ? DOCS.F : /매뉴얼/.test(t) ? DOCS.M : DOCS.G;
    const p = t.match(/p\.\s*(\d+)/);
    let pg = p ? +p[1] : null;
    if (d === DOCS.K && !pg) pg = /별지\s*제?2호/.test(t) ? 12 : 1;
    if (!pg) return null;
    return { url: `${d.f}#page=${pg + d.off}`, label: `${d.n} p.${pg}` };
  }
  function open(r) { if (!r) return false; if (/manual-env-2024/.test(r.url)) { if (g.toast) g.toast(r.label + ' · 지원단 배포 자료(원문 비공개)'); return true; }   // 시험판: 작성매뉴얼 PDF는 넣지 않음
    try { window.open(r.url, '_blank', 'noopener'); } catch (e) { /* 무시 */ } if (g.toast) g.toast(r.label + ' 열기'); return true; }
  // 출처 글자(예: 'p.57 그림9 · 고시 별지 제2호 1-2 · 법 제88조제2항제7호')를 부분마다 누를 수 있는 글자로
  const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function linkify(text, defLaw) {
    return String(text || '').split(/\s*·\s*/).filter(Boolean).map(part => {
      const r = resolve(/^p\.|^\d/.test(part) || /고시|매뉴얼|지침|법|시행|별표|제\d+조/.test(part) ? part : (defLaw ? part : 'p.' + part), false);
      return r ? `<span class="ref-a" role="link" tabindex="0" data-ref="${esc(part)}">${esc(part)}</span>` : esc(part);
    }).join(' · ');
  }
  // 누르면 열기: 칩(지침·법령·통계 제외), 출처 글자, data-ref
  const SEL = '.chip-guide, .chip-law, [data-ref], [data-pdf], .look-src, .law-src, .ag-src';
  document.addEventListener('click', e => {
    const el = e.target.closest && e.target.closest(SEL); if (!el) return;
    if (el.closest('[data-lref]') || el.hasAttribute('data-lref') || el.hasAttribute('data-law-url')) return;   // 조문 사본 창·현행 조문 단추는 그대로
    if (el.classList.contains('chip-law') && el.hasAttribute('data-sheet')) return;                             // 휴대폰 법령 조문 창(창 안에 현행 조문 단추)
    const ib = el.querySelector && el.querySelector('i'); if (ib && /통계/.test(ib.textContent)) return;          // 통계 칩은 문서 연결 없음
    const txt = el.dataset.ref || (el.dataset.pdf ? 'p.' + el.dataset.pdf : '') || (el.dataset.toast && !el.classList.contains('chip-law') ? el.dataset.toast : '') || el.textContent;
    const r = resolve(txt.replace(/^지침\s*/, ''), el.classList.contains('chip-law') || /^법령/.test(el.textContent));
    if (!r) return;
    e.preventDefault(); e.stopPropagation(); open(r);
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches && e.target.matches('.ref-a')) e.target.click(); });
  g.Refs = { DOCS, resolve, open, linkify };
})(window);
