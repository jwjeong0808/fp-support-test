/* agent-ui.js — 원인물질 후보·챙길 검체(휴대폰 m.html·m-survey.html 공통) 12.4. 보완안
   - 사건 정보 = PC가 넘긴 값(주소 #) 위에 휴대폰 '제공 메뉴'에서 고친 값(기록 info)을 덮어씀
   - ④ 검체수거: 공통 검체(commonHTML: 보존식은 집단급식소만·용수·환경) · 수거할 것 안내(smpGuideHTML). 특히 챙길 검체(focusBody)는 도움말 창에만(12.8. ④ 수거할 것에 합침)
   - ② 현장 조사 화면 위: 요약 줄(barHTML) → 누르면 도움말 창(후보·챙길 검체·비교표) → 그 안에서 '검체 채취 안내 전체 보기'
   업소명·개인정보는 다루지 않음 */
(function (g) {
  const QH = "사건 정보(잠복기, 증상, 발생 월, 섭취식품, 용수, 시설)를 식중독 표준업무 지침 원인체 10종의 특성(제5장 p.98~126, 〈참고 5〉 p.64 잠복기·증상, 〈참고 4〉 p.63 발생시기·검출 식품)과 맞춰 본 후보입니다. &lt;br&gt;&lt;b&gt;점수&lt;/b&gt;&lt;br&gt;· 잠복기가 지침 범위 안: 3점(대부분 범위면 1점 더). 범위 밖이면 후보에서 뺌&lt;br&gt;· 지침 주요증상과 맞는 증상: 1개당 1점(최대 3점)&lt;br&gt;· 발생 월이 발생시기 안: 1점&lt;br&gt;· 섭취식품이 원인식품·검출 식품 낱말과 맞음: 2점&lt;br&gt;· 지하수 사용: 노로바이러스 2점, 병원성대장균 1점&lt;br&gt;· 어린이집·유치원: 노로바이러스 1점&lt;br&gt;합계 3점 이상 중 높은 순으로 최대 4개를 보여 줍니다.&lt;br&gt;가중치는 지침이 아니라 지원단이 정한 값입니다. 원인 판단이 아니며 검사항목은 원칙적으로 30종입니다(지침 p.59 바.). 식약처 식중독원인추정시스템 결과와 함께 보세요.";
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const toD = t => { const m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})/); return m ? new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]) : null; };
  function caseInfo() {
    const q = new URLSearchParams(location.hash.slice(1)), demo = !q.get('c');
    const sp = v => (v || '').split(',').map(x => x.trim()).filter(Boolean);
    const base = demo ? { foods: ['쌀밥', '된장국', '계란말이', '제육볶음', '배추김치'], water: '지하수', sym: ['설사', '복통'], ma: '2026-06-12 12:00', fs: '2026-06-13 09:00', h: 21, t: 6 }
      : { foods: sp(q.get('f')), water: q.get('w') || '', sym: sp(q.get('s')), ma: q.get('ma') || '', fs: q.get('fs') || '', h: q.get('h') === '' || q.get('h') == null ? null : +q.get('h'), t: +q.get('t') || null };
    const r = demo ? {} : ((typeof FpRecord !== 'undefined' && FpRecord.load(q.get('c'), +q.get('pl') || 1)) || {}).info || {};
    const o = { ...base, ...r }, a = toD(o.ma), b = toD(o.fs);
    const hc = a && b && b > a ? Math.round((b - a) / 360000) / 10 : null;
    o.h = hc != null ? hc : ('ma' in r || 'fs' in r) ? null : base.h;
    o.mon = b ? b.getMonth() + 1 : base.t; o.edited = Object.keys(r).filter(k => k !== 'menu'); o.demo = demo;
    // 식단(③ 제공 메뉴, 끼니별 한 줄 '6/12 중식: 쌀밥, 된장국') → 메뉴 낱말
    o.menu = r.menu || []; o.menuFoods = [...new Set(o.menu.flatMap(l => String(l).replace(/^[^:：]*[:：]/, '').split(/[,，、]/).map(x => x.trim()).filter(Boolean)))];
    o.kid = /^KID/.test(q.get('b') || '');
    const bz = typeof CaseModel !== 'undefined' && CaseModel.BIZ_TYPES.find(x => x.code === (demo ? 'IND' : q.get('b')));
    o.meal = bz ? /^집단급식소/.test(bz.group) : null;
    return o;
  }
  // 지침 쪽수 칩: 비슷한 쪽(5쪽 안)은 하나로 묶음
  const mergeSrc = arr => { const pg = new Set(), other = new Set();
    arr.forEach(t => String(t).split(/,\s*/).forEach(x => { if (/식품안전관리지침/.test(x)) { other.add(x.replace(/^2026년\s*/, '').trim()); return; }
      for (const m of x.matchAll(/p\.(\d+(?:[·~]\d+)*)/g)) m[1].split(/[·~]/).forEach(n => pg.add(+n)); }));
    const ns = [...pg].sort((x, y) => x - y), grp = []; ns.forEach(n => { const g = grp[grp.length - 1]; if (g && n - g[1] <= 5) g[1] = n; else grp.push([n, n]); });
    return { g: grp.map(([x, y]) => x === y ? 'p.' + x : `p.${x}~${y}`).join(', '), o: [...other] }; };
  const chips = arr => { const m = mergeSrc(arr); return (m.g ? `<span class="chip chip-guide ag-src"><i>지침</i><span>${m.g}</span></span>` : '') + m.o.map(t => `<span class="chip chip-guide ag-src"><i>지침</i><span>${esc(t)}</span></span>`).join(''); };
  // 공통 검체(이상이 없어도 채취): 식품 검체는 환경조사를 해야 무엇을 채취할지 알 수 있으므로 '조사표 채취 대상'에서 고름(12.7.)
  const SHORT = { '보존식': '전량, 144시간 지나도 폐기 금지', '식품용수·음용수': '미생물용 1L 이상, 수도꼭지 화염 멸균 후 채수', '환경검체': '칼·도마·행주·종사자 손 도말' };

  // 공통 검체 → 현장 확인 조사표 항목(검체 채취 O·채취 위치만 채움. 관찰 결과·기준 이탈·가능성 점수는 직접 입력)
  const COMMAP = { '보존식': ['3-4', '보존식'], '식품용수·음용수': ['1-3', '조리용수'], '환경검체': ['3-1', '칼·도마'] };
  const where = () => { const q = new URLSearchParams(location.hash.slice(1)); return [q.get('c'), +q.get('pl') || 1]; };
  const surveyOf = () => { const [c, pl] = where(); return (c && typeof FpRecord !== 'undefined' && (FpRecord.load(c, pl) || {}).survey) || {}; };
  function setCommon(no, loc, on) {
    const [c, pl] = where(); if (!c || !no) return false;
    const r = FpRecord.load(c, pl) || {}; r.survey = r.survey || {}; const st = r.survey[no] = r.survey[no] || {};
    const parts = (st.loc || '').split(/,\s*/).map(x => x.trim()).filter(Boolean);
    if (on) { if (!parts.includes(loc)) parts.push(loc); st.sample = 'Y'; st.fromCom = (st.fromCom || []).concat(loc); }
    else { const i = parts.indexOf(loc); if (i >= 0) parts.splice(i, 1); st.fromCom = (st.fromCom || []).filter(x => x !== loc); if (!parts.length && !st.fromCom.length) { delete st.sample; delete st.fromCom; } }
    st.loc = parts.join(', '); r.updatedAt = new Date().toISOString(); FpRecord.save(c, pl, r); return true;
  }
  function build() {
    const o0 = caseInfo(), o = o0.foods.length ? o0 : { ...o0, foods: o0.menuFoods }, { list, off } = Agents.rank(o), top = list.filter(x => x.s >= 3).slice(0, 4), t2 = top.slice(0, 2);
    const egg = o.foods.some(f => /계란|달걀|지단|난/.test(f)), gw = /지하수/.test(o.water);
    const extra = [
      gw ? ['지하수 사용', '용수는 수도꼭지에서 직접 1L 이상 채수, 노로바이러스 검사 의뢰', '지침 p.61, 식품안전관리지침 p.601'] : null,
      egg ? ['달걀 섭취', '달걀이 든 조리식품 + 보관 중인 달걀 30알 이상(20알 내용물·10알 껍질째), 난각번호·포장지 사진', '지침 p.58 가.2)'] : null,
      o.kid ? ['어린이집·유치원', '화장실 손잡이·변기·정수기 수도꼭지·장난감 등 환경검체', '지침 p.58 가.*'] : null,
    ].filter(Boolean);
    // 특히 챙길 검체: 사건 조건 + 후보 1·2와 맞는 섭취식품(같은 식품은 한 줄)
    const by = new Map(), rest = [];
    t2.forEach(x => { if (x.fm.length) { const k = x.fm.join(', '); by.set(k, (by.get(k) || []).concat(x.a.n)); }
      else if (!((egg && /달걀/.test(x.a.sample[0] || '')) || (gw && /지하수|용수/.test(x.a.sample[0] || '')) || (o.kid && /화장실/.test(x.a.sample[0] || '')))) rest.push(x); });
    const focusItems = [...extra.map(([k, v]) => ({ k, v })), ...[...by].map(([k, ns]) => ({ k, v: '남은 음식·같은 조리식품과 식재료', who: ns.join('·') })),
      ...rest.map(x => ({ k: x.a.n, v: x.a.sample[0] || '' }))];
    // 식단 중 후보와 관련 있는 메뉴(섭취식품에 없는 것): 남은 음식·보관 식재료 확인
    if (o0.foods.length) { const seen = new Set(o.foods); o.menuFoods.forEach(f => { if (seen.has(f)) return; const ns = t2.filter(x => x.a.food.some(w => f.includes(w))).map(x => x.a.n); if (ns.length) focusItems.push({ k: f, v: '식단 메뉴 · 남은 음식·보관 식재료', who: ns.join('·') }); }); }
    const focusBody = focusItems.length ? `<ul class="ag-ul">${focusItems.map(f => `<li><b>${esc(f.k)}</b> ${esc(f.v)}${f.who ? ` <span class="muted">(${esc(f.who)})</span>` : ''}</li>`).join('')}</ul><div class="ag-srcrow">${chips([...extra.map(e => e[2]), 'p.63'])}</div>` : '';
    const focusHTML = focusBody ? `<div class="ag-focus"><p class="law-grp"><span class="note-icon">!</span> 이번 사건에서 특히 챙길 검체</p>${focusBody}</div>` : '';
    // 비교표: 이번 사건 vs 후보 1·2(맞는 칸 초록)
    const hit = (on, t) => on ? `<b class="ag-hit">${t}</b>` : t;
    const hr = h => h < 1 ? Math.round(h * 60) + '분' : h < 48 ? (+h.toFixed(1)) + '시간' : Math.round(h / 24) + '일';
    const incS = a => a.inc.map(([x, y]) => (x < 1 ? hr(x) : y < 48 ? +x.toFixed(1) : hr(x)) + '~' + hr(y)).join(', ') + (a.typ ? `<small>대부분 ${a.typ[0]}~${a.typ[1]}시간</small>` : '');
    const inR = a => o.h != null && a.inc.some(([x, y]) => o.h >= x && o.h <= y);
    const monS = a => !a.mon ? '연중' : a.mon[0] + '~' + a.mon[a.mon.length - 1] + '월';
    const caseFood = o.foods.length ? esc(o.foods.slice(0, 4).join(', ')) + (o.foods.length > 4 ? ` 외 ${o.foods.length - 4}` : '') : '모름';
    const rows = [
      ['잠복기', o.h != null ? Agents.fmtH(o.h) : '모름', x => hit(inR(x.a), incS(x.a))],
      ['증상', o.sym.length ? esc(o.sym.join('·')) : '모름', x => x.a.sym.map(y => hit(x.sm.includes(y), y)).join('·')],
      ['발생시기', o.mon ? o.mon + '월' : '모름', x => hit(o.mon && (!x.a.mon || x.a.mon.includes(o.mon)) && x.a.mon, monS(x.a))],
      ['섭취식품', caseFood, x => x.fm.length ? `<b class="ag-hit">${esc(x.fm.join(', '))}</b>` : `<span class="muted">${esc(x.a.food.slice(0, 3).join(', '))} 등</span>`],
    ];
    const cmpHTML = t2.length ? `<p class="law-grp" style="margin-top:14px">이번 사건과 후보 비교 <span class="small muted">맞는 칸 초록</span></p>`
      + `<table class="ag-cmp"><thead><tr><th></th><th class="ag-case">이번 사건</th>${t2.map((x, k) => `<th><span class="tag tag-cand">후보 ${k + 1}</span><b>${x.a.n}</b></th>`).join('')}</tr></thead>`
      + `<tbody>${rows.map(([k, c, f]) => `<tr><th>${k}</th><td class="ag-case">${c}</td>${t2.map(x => `<td>${f(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '';
    // 부족한 사건 정보
    const miss = [o.h == null ? '섭취·증상 일시' : '', !o.sym.length ? '주요 증상' : '', !o.foods.length ? '섭취식품' : ''].filter(Boolean);
    // ① 공통 검체 채취
    const com = Agents.common(o.meal).filter(x => SHORT[x[0]]);
    const sv = surveyOf();
    // 공통 검체: 이름 · 요령 한 줄 · 조사표 번호(체크하면 '반영')
    const SUB = { '보존식': ['통째로 전량', '식단과 맞는지 확인', '144시간 지나도 폐기 금지'], '식품용수·음용수': ['미생물용 1L 이상', '수도꼭지 화염 멸균 후 채수'], '환경검체': ['칼·도마·행주', '종사자 손 도말'] };
    const commonHTML = `<div class="smp-box"><div class="smp-h"><h3>공통 검체</h3><span class="smp-sub">이상이 없어도 채취</span><span class="spacer"></span>${chips(com.map(x => x[2]).concat('p.59'))}</div>`
      + `<ul class="smp-rows">${com.map(x => { const [no, loc] = COMMAP[x[0]] || [], sp = v => String(v || '').split(/\s*[,，]\s*/).map(y => y.trim()).filter(Boolean);
          const on = no && sv[no] && sp(sv[no].loc).includes(loc), des = no && sv[no] && sp(sv[no].tgt).includes(loc);
          const sub = SUB[x[0]] || [];
          let wx = ''; if (x[0] === '식품용수·음용수') { const gw = /지하수/.test(o.water || ''), AGS = ((g.KB || {}).workflow || {}).AG_SAMPLES || [];   // 12.8. 후보 관련 용수는 공통 줄에 합침(build 안이므로 Workflow.candSamples를 부르지 않음)
            const W = []; t2.forEach(c => AGS.filter(y => y.ag === c.a.k && y.b === 'B' && (!y.gw || gw) && /^(음용수|조리용수|식품용수|지하수 원수)$/.test(y.t)).forEach(y => { const z = W.find(w => w.t === y.t); if (z) { if (!z.who.includes(c.a.n)) z.who.push(c.a.n); } else W.push({ t: y.t, who: [c.a.n] }); }));
            if (W.length) wx = `<span class="pk-tags">${W.some(y => y.t === '지하수 원수') ? '<span class="pk-tag">지하수 원수 포함</span>' : ''}<span class="pk-tag is-cand">후보 ${esc([...new Set(W.flatMap(y => y.who))].join('·'))}</span></span>`; }
          return `<li><label class="smp-row${on ? ' on' : ''}"><input type="checkbox" data-com-no="${no || ''}" data-com-loc="${loc || ''}"${on ? ' checked' : ''}>`
            + `<span class="smp-main"><b>${x[0]}</b><small>${sub.join(' · ')}</small>${wx}</span>`
            + (no ? `<span class="smp-no">${on ? '조사표 ' + no + ' 반영' : des ? '조사표 ' + no + ' 지정' : '조사표 ' + no}</span>` : '') + '</label></li>'; }).join('')}</ul></div>`;
    // ④ 조사표 채취 대상 안내: 식품 검체 요령(공통 검체에서 옮김)
    const smpGuideHTML = `<p class="smp-guide"><b>식품</b> 먹은 것과 같은 조리식품 → 그 식재료 순 · 찬별 150g 이상, 섞지 않기</p>`
      + `<p class="smp-guide"><em>${o.meal === false ? '보존식 대상 아님 → 남은 음식·식재료 1건 이상 채취' : '보존식 외 추정 원인 식재료 1건 이상(계란·육류·김치 등)'}</em></p>`;
    // ② 요약 줄
    const names = t2.map(x => x.a.n), fk = focusItems.slice(0, 3).map(f => f.k);
    const barHTML = `<span class="agb-k">후보</span><span class="agb-v">${names.length ? esc(names.join('·')) : '좁히지 못함'}</span>`
      + (fk.length ? `<span class="agb-sep"></span><span class="agb-k">챙길 검체</span><span class="agb-v">${esc(fk.join('·'))}</span>` : '')
      + (miss.length ? `<span class="agb-miss">${esc(miss.join('·'))} 모름 → ② 제공 메뉴에서 입력</span>` : '') + '<span class="agb-go">›</span>';
    // 도움말 창
    const cond = [o.h != null ? '잠복기 ' + Agents.fmtH(o.h) : '잠복기 모름', o.sym.length ? '증상 ' + o.sym.join('·') : '증상 모름', o.mon ? o.mon + '월' : '', o.water ? '용수 ' + o.water : ''].filter(Boolean);
    const helpHTML = `<p class="agent-cond">${(o.demo ? '<span class="tag tag-hold">예시</span> ' : '') + esc(cond.join(' · '))}${o.edited.length ? ' <span class="tag tag-cand">현장에서 고침</span>' : ''}</p>`
      + (miss.length ? `<p class="ag-miss">${esc(miss.join('·'))}을(를) 모릅니다. ② 기록조사 '사건 정보 확인·수정'에서 입력하면 후보가 다시 계산됩니다.</p>` : '')
      + focusHTML + cmpHTML
      + `<button class="btn btn-block" type="button" data-agopen="ag-full" style="margin-top:12px">검체 채취 안내 전체 보기</button>`;
    // 전체 보기(간단히): 후보별 챙길 검체만, 그 밖의 원인체는 접음
    const card = x => `<div class="ag-card"><div class="ag-h"><b>${x.a.n}</b><span class="tag tag-cand">후보</span>${chips([x.a.src])}</div>
      <div class="ag-row"><span class="ag-k">잠복기</span><span>${esc(x.a.incT)}</span></div>
      <div class="ag-row"><span class="ag-k">챙길 검체</span><span><ul class="ag-ul">${x.fm.length ? `<li><b>이 사건: ${esc(x.fm.join(', '))}</b></li>` : ''}${x.a.sample.slice(0, 2).map(t => `<li>${esc(t)}</li>`).join('')}${x.a.env ? `<li>환경: ${esc(x.a.env)}</li>` : ''}</ul></span></div></div>`;
    const fullHTML = `<p class="law-grp">후보 ${top.length ? top.length + '개' : '없음'} <span class="small muted">점수 순</span></p>` + (top.length ? top.map(card).join('') : '<p class="small muted">조건이 맞는 후보가 없습니다.</p>')
      + (list.length > top.length ? `<details class="ag-more"><summary>그 밖의 원인체 ${list.length - top.length}개</summary>${list.slice(top.length).map(card).join('')}</details>` : '')
      + (off.length ? `<p class="small muted" style="margin:8px 0">잠복기 범위 밖: ${off.map(a => a.n).join(', ')}</p>` : '');
    // ④ 검체수거 맨 위: 조건 한 줄 + 후보 1·2(누르면 비교표)
    // ④ 검체수거 원인물질 후보(12.8.): 접힌 상태 = 후보 이름만, 누르면 펼쳐서 비교표 + 후보별 검체 채취 안내
    const candHTML = (miss.length ? `<p class="ag-miss">${esc(miss.join('·'))} 모름 → ② 제공 메뉴에서 입력</p>` : '')
      + (t2.length ? `<ol class="cand-ol">${t2.map((x, k) => `<li><button type="button" data-agtoggle aria-expanded="false"><span class="tag tag-cand">후보 ${k + 1}</span><b>${esc(x.a.n)}</b><span class="cand-go">›</span></button></li>`).join('')}</ol>`
        + `<div class="cand-more" hidden>${cmpHTML.replace('margin-top:14px', 'margin-top:12px')}<p class="law-grp" style="margin-top:16px">검체 채취 안내 <span class="small muted">후보 ${top.length}개 점수 순</span></p>${top.map(card).join('')}`
        + (list.length > top.length ? `<details class="ag-more"><summary>그 밖의 원인체 ${list.length - top.length}개</summary>${list.slice(top.length).map(card).join('')}</details>` : '')
        + (off.length ? `<p class="small muted" style="margin:8px 0 0">잠복기 범위 밖: ${off.map(a => a.n).join(', ')}</p>` : '') + '</div>'
        : '<p class="small muted" style="margin:6px 0 0">사건 정보로는 후보를 좁히지 못했습니다.</p>');
    // 환경조사 항목별 후보 관련 확인점: { '1-1': ['살모넬라: 달걀·가금류 원료', ...] }
    const checks = {}; t2.forEach(x => Object.entries(Agents.CHECK[x.a.k] || {}).forEach(([no, t]) => (checks[no] = checks[no] || []).push(`${x.a.n}: ${t}`)));
    return { o, top, t2, miss, checks, candHTML, commonHTML, focusHTML, focusBody, smpGuideHTML, comShown: com.map(x => COMMAP[x[0]]).filter(Boolean), cmpHTML, barHTML, helpHTML, fullHTML };
  }
  // 창 두 개(도움말 → 전체 보기)를 붙이고, 요약 줄·공통 검체를 그림. 화면마다 render()를 다시 부르면 됨
  function mount() {
    if (!document.getElementById('ag-help')) {
      document.body.insertAdjacentHTML('beforeend',
        `<div class="sheet" id="ag-help" role="dialog" aria-label="원인물질 후보와 챙길 검체"><div class="grab"></div>
          <div class="ag-sh" data-fb="AGENT.CAND"><h3>원인물질 후보 · 챙길 검체</h3><span class="tag tag-cand">후보</span><button class="qhelp" type="button" aria-label="후보 기준과 점수 보기" data-help="${QH}">?</button><span class="spacer"></span><button class="btn btn-sm" type="button" data-agclose>닫기</button></div>
          <div id="ag-help-body"></div></div>
        <div class="sheet" id="ag-full" role="dialog" aria-label="검체 채취 안내 전체"><div class="grab"></div>
          <div class="ag-sh"><h3>검체 채취 안내 전체</h3><span class="spacer"></span><button class="btn btn-sm" type="button" data-agopen="ag-help">‹ 돌아가기</button></div>
          <div id="ag-full-body"></div></div>`);
      const bg = document.getElementById('sheet-bg');
      const close = () => { document.querySelectorAll('#ag-help.open, #ag-full.open').forEach(s => s.classList.remove('open')); };
      document.addEventListener('click', e => {
        const tg = e.target.closest('[data-agtoggle]');
        if (tg) { const box = tg.closest('#ag-cand'), more = box && box.querySelector('.cand-more'); if (more) { const on = more.hidden; more.hidden = !on; box.classList.toggle('is-open', on); box.querySelectorAll('[data-agtoggle]').forEach(b => b.setAttribute('aria-expanded', on)); } return; }
        const op = e.target.closest('[data-agopen]');
        if (op) { document.querySelectorAll('.sheet.open').forEach(s => s.classList.remove('open')); render(); document.getElementById(op.dataset.agopen).classList.add('open'); bg && bg.classList.add('open'); document.getElementById(op.dataset.agopen).scrollTop = 0; return; }
        if (e.target.closest('[data-agclose]')) { close(); bg && bg.classList.remove('open'); }
      });
      bg && bg.addEventListener('click', close);
      document.addEventListener('change', e => { const i = e.target.closest('[data-com-no]'); if (!i) return;
        const ok = setCommon(i.dataset.comNo, i.dataset.comLoc, i.checked); render();
        if (typeof window.unsent === 'function') window.unsent();
        if (typeof window.toast === 'function') window.toast(ok ? (i.checked ? `조사표 ${i.dataset.comNo} 검체 채취 O (관찰 결과·점수는 조사표에서 입력)` : `조사표 ${i.dataset.comNo} 채취 표시를 지웠습니다`) : '예시 화면은 저장하지 않습니다'); });
    }
    return render();
  }
  // 화면에 보여 준 후보를 기록에 남김(작업 B-5, 판단이 아니라 '무엇을 보여 줬나'). 바뀔 때만 저장하고 수정 시각(updatedAt)은 건드리지 않음
  function keepShown(b) { const [c, pl] = where(); if (!c || typeof FpRecord === 'undefined') return;
    const r = FpRecord.load(c, pl) || {}, ag = b.top.map(x => ({ k: x.a.k, score: x.s }));
    if (r.shown && JSON.stringify(r.shown.agents) === JSON.stringify(ag) && r.shown.kb === g.KB.version) return;
    r.shown = { agents: ag, kb: g.KB.version, at: new Date().toISOString() }; FpRecord.save(c, pl, r); }
  function render() {
    const b = build(); keepShown(b);
    const set = (id, h) => { const el = document.getElementById(id); if (el) el.innerHTML = h; };
    set('ag-bar', b.barHTML); set('ag-cand', b.candHTML); { const c = document.getElementById('ag-cand'); if (c && c.classList.contains('is-open')) { const m = c.querySelector('.cand-more'); if (m) m.hidden = false; c.querySelectorAll('[data-agtoggle]').forEach(x => x.setAttribute('aria-expanded', true)); } } set('ag-focus', b.focusBody); set('smp-guide', b.smpGuideHTML);
    const fs = document.getElementById('ag-focus-sec'); if (fs) fs.hidden = !b.focusBody;
    const det = document.getElementById('ci-det'); if (det && b.miss.length && !det.dataset.touched) det.open = true; set('ag-common', b.commonHTML); set('ag-help-body', b.helpHTML); set('ag-full-body', b.fullHTML);
    const bar = document.getElementById('ag-bar'); if (bar) bar.classList.toggle('is-miss', b.miss.length > 0);
    return b;
  }
  g.AgentUI = { caseInfo, build, mount, render, toD };
})(window);
