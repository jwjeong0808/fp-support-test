/* law-refs.js — '보류-자문 필요' 법령 항목의 후보 조문(발췌)과 현행 조문 링크.
   - 조문 발췌는 참고자료 PDF 원문에서 옮겼다: 식품안전기본법 법률 제20827호(2026. 3. 19. 시행), 식품위생법 법률 제21525호(2026. 10. 8. 시행), 감염병예방법 법률 제21521호(2026. 10. 8. 시행),
     식중독 발생원인 조사절차에 관한 규정(식약처고시 제2022-25호, 2023. 1. 1. 시행). '…'는 줄인 부분, [[ ]]는 강조.
   - 어느 조문이 현장 조치의 근거인지는 자문 결론 전이다. 시스템은 후보만 보여 주고 판단하지 않는다.
   - adv: 사전송부자료의 자문 번호(법령-n). */
(function (global) {
  const FL = '법률 제21525호(2026. 10. 8. 시행)', IL = '법률 제21521호(2026. 10. 8. 시행)', GS = '고시 제2022-25호(2023. 1. 1. 시행)';
  const F = a => 'https://www.law.go.kr/법령/식품위생법/' + a;
  const I = a => 'https://www.law.go.kr/법령/감염병의예방및관리에관한법률/' + a;
  const G = 'https://www.law.go.kr/행정규칙/식중독발생원인조사절차에관한규정';
  const KB = '법률 제20827호(2026. 3. 19. 시행)', K = a => 'https://www.law.go.kr/법령/식품안전기본법/' + a;
  const AP = '법률 제18748호(2023. 3. 24. 시행)', A = a => 'https://www.law.go.kr/법령/행정절차법/' + a;
  const ART = global.KB.lawRefs.ART;
  // 자문 항목: 현장 업무(지침 표현 그대로)를 어느 조문에 연결할지. task·src: 업무와 지침 출처, link: 연결안(1안·2안…), ask: 질의 한 줄
  //  연결안 한 줄 = { who: 대상(없으면 업무 전체), to: [조문 키 | 'G:지침 표기' | 'T:조문 표기' | '?'] }
  const L = (...lines) => lines.map(x => Array.isArray(x) ? { to: x } : x);
  const ITEMS = global.KB.lawRefs.ITEMS;
  const hl = s => s.replace(/\[\[(.+?)\]\]/g, '<span class="hl">$1</span>');
  // ext=true: 조문 머리에 '현행 확인' 버튼(자문 화면)
  function artHTML(k, ext) {
    const a = ART[k];
    const tags = (a.who ? `<span class="lt-tag who">권한 ${a.who}</span>` : '') + (a.when ? `<span class="lt-tag when">대상 ${a.when}</span>` : '');
    const hd = ext === true ? `<div class="lt-hd"><small>${a.h} · ${a.base}</small>${a.url ? `<button class="lk" type="button" data-ext="${a.url}">현행 확인</button>` : ''}</div>` : `<small>${a.h} · ${a.base}</small>`;
    return `<div class="law-text${a.kind === 'guide' ? ' is-guide' : ''}" data-art="${k}" style="margin-bottom:8px">${hd}${tags ? `<div class="lt-tags">${tags}</div>` : ''}${hl(a.t)}${a.memo ? `<span class="law-memo">${a.memo}</span>` : ''}</div>`;
  }
  // 연결 대상 칩: 법령 종류별 색. 'G:' 지침, 'T:' 표기만, '?' 확인 필요
  const SHORT = [[/^식품위생법 시행규칙/, '식품위생법 시행규칙', 'rule'], [/^식품위생법/, '식품위생법', 'law'], [/^식품안전기본법/, '식품안전기본법', 'law'], [/^행정절차법/, '행정절차법', 'other'], [/^식중독 발생원인 조사절차에 관한 규정/, '조사절차 고시', 'gosi'],
    [/^집단급식소 급식안전관리 기준/, '급식안전관리 고시', 'gosi'], [/^감염병의 예방 및 관리에 관한 법률/, '감염병예방법', 'other'], [/^학교급식법 시행규칙/, '학교급식법 시행규칙', 'other']];
  function lchip(k) {
    if (k === '?') return '<span class="lc k-q">근거 조문 확인 필요</span>';
    if (k.startsWith('G:')) return `<span class="lc k-guide"><small>지침</small><b>${k.slice(2).replace(/^지침 /, '')}</b></span>`;
    if (k.startsWith('T:')) return `<span class="lc k-rule"><small>${k.slice(2).replace(/ \[.*$/, '')}</small><b>${k.slice(2).replace(/^.* (\[)/, '$1')}</b></span>`;
    const a = ART[k]; if (!a) return '';
    const tip = [a.who && '권한: ' + a.who, a.when && '대상: ' + a.when].filter(Boolean).join(' · ');
    if (a.c) return `<span class="lc k-${a.c[1]}" data-k="${k}"${tip ? ` title="${tip}"` : ''}><small>${a.c[0]}</small><b>${a.c[2]}</b>${a.c[3] ? `<em>${a.c[3]}</em>` : ''}</span>`;
    if (a.kind === 'guide') return `<span class="lc k-guide" data-k="${k}"><small>지침</small><b>${a.h.replace(/^.*지침 /, '').replace(/\(.*$/, '')}</b></span>`;
    const sh = SHORT.find(([re]) => re.test(a.h)) || [null, '', 'law'];
    const rest = a.h.replace(sh[0] || /^/, '').trim();
    const m = rest.match(/^((?:제\d+조(?:의\d+)?)|(?:\[별표 \d+\]))(?:\((.+?)\))?\s*(.*)$/) || [null, rest, '', ''];
    const sub = (m[3] || '').replace(/ \/ .*/, '').trim();
    return `<span class="lc k-${sh[2]}" data-k="${k}"${tip ? ` title="${tip}"` : ''}><small>${sh[1]}</small><b>${m[1]}${sub ? ' ' + sub : ''}</b>${m[2] ? `<em>${m[2]}</em>` : ''}</span>`;
  }
  // 연결안 도식: [n안] (대상) ──▶ 조문 칩
  function linkHTML(it, noTask) {
    if (!it.link) return '';
    const one = it.link.length === 1;
    return `<div class="lnk">${noTask ? '' : `<div class="lnk-task"><span class="lnk-k">현장 업무</span><b>${it.task}</b><span class="lc k-guide"><small>지침</small><b>${it.src.replace(/^지침 /, '')}</b></span></div>`}`
      + it.link.map((lines, n) => `<div class="lnk-row"><span class="lnk-no">${one ? '연결안' : (n + 1) + '안'}</span><div class="lnk-lines">${lines.map(l =>
        `<div class="lnk-line">${l.who ? `<span class="lnk-who">${l.who}</span>` : ''}<span class="lnk-ar" aria-hidden="true"></span><span class="lnk-to">${l.to.map(lchip).join('')}</span></div>`).join('')}</div></div>`).join('')
      + '</div>';
  }
  // 자문 질의: 문자열(안내) 또는 { why, opts, ask, points } / { why, groups: [{ label, opts, ask, points }] }
  function qHTML(q, hold) {
    if (typeof q === 'string') return `<div class="hold-box"><b>${hold === false ? '안내' : '자문 질의'}</b> · ${q}</div>`;
    const gs = q.groups || [{ opts: q.opts, ask: q.ask, points: q.points }], one = !q.groups;
    const g1 = g => (g.label ? `<div class="qa-l">${g.label}</div>` : '')
      + (g.opts ? `<ol class="qa-opts">${g.opts.map((o, i) => `<li><b>${i + 1}안</b><span>${o}</span></li>`).join('')}</ol>` : '')
      + (one && q.why ? `<p class="qa-why"><b>사유</b> ${q.why}</p>` : '')
      + (g.ask ? `<p class="qa-ask"><b>자문 질의</b> ${g.ask}</p>` : '')
      + (g.points ? `<ol class="qa-pts">${g.points.map(t => `<li>${t}</li>`).join('')}</ol>` : '');
    return `<div class="hold-box qa">${!one && q.why ? `<p class="qa-why"><b>사유</b> ${q.why}</p>` : ''}${gs.map(g => `<div class="qa-g">${g1(g)}</div>`).join('')}</div>`;
  }
  // 자문 질의 목록: 1번 = 기본 질의(여러 안이면 '택 1' 안내), 안에 딸린 질의는 1번 아래 '(n안 관련 질의)', 나머지는 2번부터
  function askHTML(it) {
    const P = it.points || [], sub = P.filter(x => typeof x === 'object'), rest = P.filter(x => typeof x === 'string');
    const n = it.link ? it.link.length : 0;
    const first = n > 1 ? it.ask.replace(/\.$/, '') + `(${it.link.map((_, i) => i + 1).join(', ')}안 중 택 1 혹은 기타 의견)` : it.ask;
    return `<ol class="qa-pts"><li><span class="qa-m">${first}${it.askNote ? ' ' + it.askNote : ''}</span>${sub.length ? `<ul class="qa-sub">${sub.map(x => `<li><b>(${x.l || x.o + '안'} 관련 질의)</b> ${x.t}</li>`).join('')}</ul>` : ''}</li>${rest.map(t => `<li><span class="qa-m">${t}</span></li>`).join('')}</ol>`;
  }
  // 시트·대화상자 본문(휴대폰·PC·모아보기 공통)
  function html(id, review) {
    const it = ITEMS[id]; if (!it) return '';
    if (it.link) {
      const links = [...new Map(it.arts.filter(k => ART[k].url).map(k => [ART[k].url, ART[k].h.replace(/\(.+$/, '').replace(/ [①-⑩].*$/, '')])).entries()];
      const arts = review
        ? `<details class="arts arts-rv"><summary><b>후보 조문 원문 ${it.arts.length}건</b><span class="small muted">형광은 판단에 필요한 문구</span><span class="arts-tg" aria-hidden="true"></span></summary>${it.arts.map(k => artHTML(k, true)).join('')}</details>`
        : `<details class="arts" open><summary>후보 조문 원문 ${it.arts.length}건 <span class="small muted">형광 표시는 판단에 필요한 문구</span></summary>${it.arts.map(k => artHTML(k)).join('')}</details>`;
      if (!review) return `<div class="law-head"><span class="law-tag">법령</span><span class="law-title">${it.task}</span><span class="tag tag-hold">확인 중</span></div>
        <div class="law-meta">근거 조문을 확인하고 있습니다. 확정 전에는 후보 조문을 참고로만 보여 줍니다.</div>${arts}
        <div class="law-notice"><div>위 발췌는 각 조문 아래 적은 <b>시행본 기준</b> 사본입니다. <b>현행 조문은 국가법령정보센터에서 확인</b>하세요.</div></div>
        <div class="law-links">${links.map(([u, n]) => `<button class="btn btn-law" type="button" data-ext="${u}">${n} 현행 확인</button>`).join('')}</div>`;
      return `<div class="law-head"><span class="law-title">${it.task}</span><span class="lc k-guide"><small>지침</small><b>${it.src.replace(/^지침 /, '')}</b></span></div>
        <div class="hold-box qa"><p class="qa-ask"><b>자문 질의</b></p>${askHTML(it)}</div>`;
    }
    const links = [...new Map(it.arts.map(k => [ART[k].url, ART[k].h.replace(/\(.+$/, '').replace(/ [①-⑩].*$/, '')])).entries()];
    // 12.24. 사용자 화면(review 아님)에는 자문 표시·자문 질의·표시 위치를 보이지 않음(자문 내용은 내부 보관, 12.23. 결정)
    if (!review) return `<div class="law-head"><span class="law-tag">법령</span><span class="law-title">${it.t}</span>${it.hold === false ? '' : '<span class="tag tag-hold">확인 중</span>'}</div>
      <div class="law-meta">${it.hold === false ? '현장에서 근거로 보여 줄 조문입니다.' : '후보 조문을 나란히 보여 줍니다. 어느 것이 근거인지는 확인하고 있습니다.'}</div>
      ${it.arts.map(k => artHTML(k)).join('')}
      ${it.hold === false ? qHTML(it.q, false) : ''}
      <div class="law-notice"><div>위 발췌는 각 조문 아래 적은 <b>시행본 기준</b> 사본입니다. 법령이 개정되었을 수 있으니 <b>현행 조문은 국가법령정보센터에서 확인</b>하세요.</div></div>
      <div class="law-links">${links.map(([u, n]) => `<button class="btn btn-law" type="button" data-ext="${u}">${n} 현행 확인</button>`).join('')}</div>`;
    return `<div class="law-head"><span class="law-tag">법령</span><span class="law-title">${it.t}</span>${it.hold === false ? '' : `<span class="tag tag-hold">보류-자문 필요 · ${it.adv}</span>`}</div>
      <div class="law-meta">${it.hold === false ? '현장에서 근거로 보여 줄 조문입니다.' : '후보 조문을 나란히 보여 줍니다. 어느 것이 근거인지는 자문 결론 전입니다.'} 표시 위치: ${it.where}</div>
      ${it.arts.map(k => artHTML(k)).join('')}
      ${qHTML(it.q, it.hold)}
      <div class="law-notice"><div>위 발췌는 각 조문 아래 적은 <b>시행본 기준</b> 사본입니다. 법령이 개정되었을 수 있으니 <b>현행 조문은 국가법령정보센터에서 확인</b>하세요.</div></div>
      <div class="law-links">${links.map(([u, n]) => `<button class="btn btn-law" type="button" data-ext="${u}">${n} 현행 확인</button>`).join('')}</div>`;
  }
  const chip = (id, label) => ITEMS[id] ? `<button class="chip chip-law" type="button" data-lref="${id}"><i>법령</i><span>${label || (ITEMS[id].hold === false ? '근거 조문' : '후보 조문')}</span>${ITEMS[id].hold === false ? '' : '<b class="st hold">보류</b>'}</button>` : '';
  global.LawRef = { ART, ITEMS, html, chip, qHTML, lchip, linkHTML, artHTML };
})(window);
