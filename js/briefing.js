/* briefing.js — PC ① 출동 전 '사전 브리핑'(12.7. 사전 브리핑 작업지시)
   - 데이터와 규칙으로 항목을 찾아 정해진 틀에 채움(생성형 AI 없음). 같은 입력이면 같은 결과
   - B1 사건 조건 · B3 원인물질 후보(Agents.rank 그대로) · B2 도내 비슷한 사건(경기 확정통계 집계)
     (12.17. 정함·12.18. 12.9. 판에 반영. 화면 순서: 사건 조건 → 원인물질 후보 → 현장 중점 확인 → 특히 챙길 검체 → 참고(같은 시설 유형): 도내 비슷한 사건 · 위생 위반.
      보이는 번호는 B1~B6 차례, 내부 구역 이름은 그대로)
     B4 이 업종에서 자주 지적된 위생 위반(식약처 점검·위반 합성데이터, 경기 전체 구성비 + 시군 30건 이상만, %만)
     B5 현장 중점 확인 · B6 특히 챙길 검체
   - 항목마다 도움됨 / 틀림 / 해당 없음 평가 → 사건 briefing{ bid, kb, app, cond, items[{id,sec,rank,rating}], at }
     글자·정확한 일시·사건 ID는 저장하지 않음(연·월만)
   - 원인 판단이 아님. 후보는 회색 '후보' */
(function (g) {
  const KB = g.KB, M = g.CaseModel;
  const FP = (KB.statsFp || {}).FP, FMAP = (KB.statsFp || {}).FAC_MAP || {};
  const IN = KB.statsInsp || {}, CLS_ITEM = (KB.codes || {}).INSP_CLS_ITEM || {};
  const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const MIN = 3;          // 이 건수 미만은 숫자 대신 '3건 미만'
  const PCT_BASE = 10;    // 비율은 원인균이 밝혀진 사건이 10건 이상일 때만(그 밖에는 순위만)
  const sum = o => Object.values(o || {}).reduce((a, b) => a + b, 0);
  const top = (o, n, skip) => Object.entries(o || {}).filter(([k]) => !(skip || []).includes(k)).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n);
  const ym = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
  const band = n => n == null || n === '' ? '' : n < 10 ? '1~9' : n < 30 ? '10~29' : n < 50 ? '30~49' : n < 100 ? '50~99' : '100 이상';
  const incBand = h => h == null ? '모름' : h < 6 ? '0~6h' : h < 12 ? '6~12h' : h < 24 ? '12~24h' : h < 72 ? '24~72h' : '72h 이상';
  const monthOf = r => { const m = String(r.firstSymptomAt || r.mealAt || '').match(/^\d{4}-(\d{1,2})/); return m ? +m[1] : null; };

  // 시스템 시설·업종 → 점검자료 업종(12.7. 결정: 집단급식소는 하나로, 위탁은 위탁급식영업, 가정집·행사·불명 해당 없음)
  function inspUpjong(c) {
    const U = IN.UPJONG_MAP, r = c.report || {}, b = r.bizType; if (!U || !b) return '';
    if (U.none.includes(b)) return '';
    if (b === 'RES') return U.RES;
    const bz = M.BIZ_TYPES.find(x => x.code === b);
    if (bz && bz.group.startsWith('집단급식소')) return (c.pre || {}).mealType === '위탁' ? U.mealWitak : U.meal;
    return U.up[r.upjong] || '';
  }
  function cond(c) {
    const r = c.report || {}, bz = M.BIZ_TYPES.find(x => x.code === r.bizType);
    return { sigungu: c.sigungu || ((c.places || [])[0] || {}).sigungu || '', facility: r.bizType || '', facName: bz ? bz.label : '', upjong: inspUpjong(c),
      month: monthOf(r), patients: r.patients, patientsBand: band(r.patients), symptoms: (r.symptoms || []).slice(), inc: M.incubation(r), incBand: incBand(M.incubation(r)),
      foods: (r.foods || []).slice(), water: r.water || '', mealType: (c.pre || {}).mealType || '' };
  }

  function build(c) {
    const C = cond(c), items = [];
    const add = (sec, id, x) => items.push(Object.assign({ sec, id, rank: items.filter(y => y.sec === sec).length + 1 }, x));
    // B2 도내 비슷한 사건
    const fk = FMAP[C.facility], B2 = { fac: fk || '', months: [], n: 0, known: 0, agents: [], unk: 0, src: [], sg: null };
    if (FP && fk) {
      const ms = C.month ? [((C.month + 10) % 12) + 1, C.month, (C.month % 12) + 1] : Object.keys(FP.facMonAgent[fk] || {}).map(Number);
      const A = {}; ms.forEach(m => Object.entries((FP.facMonAgent[fk] || {})[m] || {}).forEach(([k, v]) => { A[k] = (A[k] || 0) + v; }));
      const skip = ['불명', '기타세균', '기타바이러스'];
      Object.assign(B2, { months: C.month ? ms : [], n: sum(A), unk: A['불명'] || 0 }); B2.known = B2.n - B2.unk;
      B2.agents = top(A, 3, skip).map(([k, v]) => ({ k, v, p: B2.known >= PCT_BASE ? Math.round(v / B2.known * 100) : null }));
      if (C.sigungu && FP.sgFac[C.sigungu]) B2.sg = (FP.sgFac[C.sigungu] || {})[fk] || 0;
      if (B2.n >= MIN) B2.agents.forEach(a => add('B2', 'BR.STAT.AGENT.' + a.k, { text: a.k }));
      if (C.sigungu && B2.sg != null) add('B2', 'BR.STAT.SG', { text: `${C.sigungu} 같은 시설 확정 사건` });
    }
    // B3 원인물질 후보
    let ranked = [];
    if (g.Agents) { const o = { h: C.inc, sym: C.symptoms, mon: C.month, foods: C.foods, water: C.water, kid: /^KID/.test(C.facility) };
      ranked = g.Agents.rank(o).list.filter(x => x.s >= 3).slice(0, 4);
      ranked.forEach(x => add('B3', 'AGENT.' + x.a.k, { text: x.a.n, agent: x })); }
    // B4 이 업종에서 자주 지적된 위생 위반
    const up = C.upjong, gg = up && IN.GG && IN.GG[up], sgp = up && IN.SG && (IN.SG[C.sigungu] || {})[up];
    const B4 = { up, rows: [], sg: !!sgp, ok: !!(gg && gg.ok) };
    if (gg && gg.ok) { B4.rows = Object.entries(gg.pct).slice(0, 5).map(([k, p]) => ({ k, p, sp: sgp ? sgp[k] ?? 0 : null }));
      B4.rows.forEach(x => add('B4', 'BR.INSP.' + x.k, { text: x.k })); }
    // B5 현장 중점 확인: 먼저 확인(처분 규정) + 후보 1·2와 관련된 조사표 확인점
    const meal = (() => { const bz = M.BIZ_TYPES.find(x => x.code === C.facility); return !bz || M.isMeal(bz); })();
    // 12.24. 추가: 확인 문구를 현장 화면(조사표 뒷면 문구)과 같게, 후보 관련 확인은 현장 환경조사 단계 이름도
    const TAB = { 1: '오염된 원료(용수)', 2: '보관', 3: '작업(조리) 공정', 4: '주위 환경' };
    const B5 = [{ id: 'WF.P01', t: '소비기한 경과 원료 또는 제품의 사용·보관', note: '먼저 확인 · 조사표 1-1' }];
    if (meal) B5.push({ id: 'WF.A17', t: '보존식 144시간 이상 보관(매회 1인분, 영하 18℃ 이하)', note: '먼저 확인 · 조사표 3-4' });
    B5.push({ id: 'WF.P03', t: '칼·도마 식품별 구분 사용', note: '먼저 확인 · 조사표 3-1' });
    const CK = (g.Agents && g.Agents.CHECK) || {};
    ranked.slice(0, 1).forEach(x => Object.entries(CK[x.a.k] || {}).filter(([k]) => k !== 'kbId').slice(0, 3).forEach(([no, t]) => {
      if (!B5.some(y => y.t === t)) B5.push({ id: `AGENT.CHECK.${x.a.k}.${no}`, t, note: `${x.a.n} 후보 · ${TAB[String(no)[0]] || '환경조사'} · 조사표 ${no}` }); }));
    B5.forEach(x => add('B5', x.id, { text: x.t }));
    // B6 특히 챙길 검체: 후보 1·2와 맞는 섭취식품 + 후보별 수거 대상(kb workflow AG_SAMPLES)
    const AGS = (KB.workflow || {}).AG_SAMPLES || [], B6 = new Map(), gw = /지하수/.test(C.water), kid = /^KID/.test(C.facility);
    const put = (t, who) => { const x = B6.get(t); if (x) { if (!x.who.includes(who)) x.who.push(who); } else B6.set(t, { t, who: [who] }); };
    ranked.slice(0, 2).forEach(x => { (x.fm || []).forEach(f => put(f + '와 그 원재료', x.a.n));
      AGS.filter(y => y.ag === x.a.k && (!y.gw || gw) && (!y.kid || kid)).slice(0, 2).forEach(y => put(y.t, x.a.n)); });
    while (B6.size > 6) B6.delete([...B6.keys()].pop());
    [...B6.values()].forEach((x, i) => add('B6', 'BR.SAMPLE.' + x.t.replace(/[^가-힣A-Za-z0-9]/g, ''), { text: x.t }));
    return { cond: C, items, B2, B3: ranked, B4, B5, B6: [...B6.values()] };
  }

  // ---------- 화면 ----------
  const RATES = ['도움됨', '틀림', '해당 없음'];
  const RATE_ON = false;   // 12.7. 프로토타입: 평가 단추는 빼 둠(시범 때 켬)
  function state(c) { c.briefing = c.briefing || { bid: 'B-' + Math.random().toString(36).slice(2, 8), items: [], at: {} }; return c.briefing; }
  const rateBtns = (st, id) => { if (!RATE_ON) return ''; const r = ((st.items || []).find(x => x.id === id) || {}).rating; return `<span class="br-rate" data-br-id="${esc(id)}">${RATES.map(t => `<button type="button" data-br-r="${t}" aria-pressed="${r === t}">${t}</button>`).join('')}</span>`; };
  const chip = (i, t, tip) => `<span class="chip chip-guide" title="${esc(tip || '')}"><i>${i}</i><span>${esc(t)}</span></span>`;
  const hr = h => g.Agents ? g.Agents.fmtH(h) : h + '시간';
  const span = a => { const lo = Math.min(...a.inc.map(x => x[0])), hi = Math.max(...a.inc.map(x => x[1])), f = h => h < 1 ? Math.round(h * 60) + '분' : h < 48 ? (+h.toFixed(1)) + '시간' : Math.round(h / 24) + '일'; return `잠복기 ${f(lo)}~${f(hi)}`; };
  const CLS = { '보존및유통기준': '보존 및 유통기준', '원료의구비요건': '원료의 구비요건', '제조.가공기준': '제조·가공기준', '첨가물사용기준': '첨가물 사용기준', '위생관리불량': '위생관리 불량', '위생(보관)불량': '위생(보관) 불량', '자가품질관리': '자가품질 관리', '검사미필': '검사 미필' };
  function html(c) {
    const B = build(c), C = B.cond, st = state(c), rb = id => rateBtns(st, id);
    const condChips = [C.sigungu || '시군 모름', C.facName || '시설 모름', C.upjong || '', C.month ? C.month + '월' : '발생 월 모름', C.patientsBand ? '환자 ' + C.patientsBand + '명' : '환자 수 모름',
      C.inc != null ? '잠복기 ' + hr(C.inc) : '잠복기 모름', (C.symptoms || []).join('·') || '증상 모름', (C.foods || []).slice(0, 4).join(' · ') || '섭취식품 모름'].filter((t, i, l) => t && l.indexOf(t) === i)
      .map(t => `<span class="${/모름$/.test(t) ? 'unk' : ''}">${esc(t)}</span>`).join('');
    const lack = t => `<p class="br-lack">${t}</p>`;
    // B2: 원인균 상위 3 막대(추정감염원 구분은 자료가 적어 뺌, 12.7.)
    const b2 = B.B2; let b2h;
    const bar = (p, cls) => `<span class="br-bar${cls ? ' ' + cls : ''}"><span style="width:${Math.min(100, p || 0)}%"></span></span>`;
    if (!b2.fac) b2h = lack('시설상세를 고르면 도내 같은 시설의 확정 사건을 보여 줍니다.');
    else if (b2.n < MIN) b2h = lack('같은 시설·같은 계절 확정 사건이 3건 미만이라 보여 주지 않습니다.');
    else b2h = `<p class="br-sub"><b>${esc(b2.fac)}</b> · ${b2.months.length ? b2.months.join('·') + '월' : '전체 기간'} · 확정 사건 <b>${b2.n}건</b> <span class="muted">(불명 ${b2.unk}건 제외)</span></p>`
      + (b2.agents.length ? `<div class="br-rows">${b2.agents.map((a, i) => `<div class="br-row"><span class="rk">${i + 1}</span><span class="nm">${esc(a.k)}</span>${a.p != null ? bar(a.p) + `<span class="pc">${a.p}%</span>` : '<span class="pc muted">사건이 적어 순위만</span>'}${rb('BR.STAT.AGENT.' + a.k)}</div>`).join('')}</div>` : lack('밝혀진 원인균이 없습니다.'))
      + (C.sigungu && b2.sg != null ? `<p class="br-foot">${esc(C.sigungu)} 같은 시설 확정 사건(전체 기간): <b>${b2.sg < MIN ? '3건 미만' : b2.sg + '건'}</b></p>` : '');
    // B3
    // 12.18. 순위 번호와 1·2순위 강조(아래 현장 중점 확인·검체가 쓰는 후보가 보이게). '후보' 칩(회색)은 그대로 — 판단 아님
    const b3h = B.B3.length ? `<div class="br-rows">${B.B3.map((x, i) => `<div class="br-row ${i < 2 ? 'is-top' : 'is-low'}"><span class="rk is-cand">후보</span><span class="nm"><em class="ord">${i + 1}</em>${esc(x.a.n)}</span><span class="ds">${esc(span(x.a))}${x.fm.length ? ' · 섭취식품 ' + esc(x.fm.join(', ')) : ''}</span>${rb('AGENT.' + x.a.k)}</div>`).join('')}</div>`
      : lack('잠복기·증상·섭취식품을 넣으면 후보가 나옵니다.');
    // 12.24. 검증 11: 잠복기가 긴(최장 72시간 넘음) 후보가 있으면 식단 조사 기간 7일 안내(지침 p.53 다.1)①: 최소 3일 전, 긴 잠복기 원인균 의심 시 7일 전까지)
    const longInc = B.B3.filter(x => Math.max(...(x.a.inc || [[0, 0]]).map(r => r[1])) > 72);
    const b3x = longInc.length ? `<p class="br-menu-d"><b>식단 조사 기간 7일</b> 잠복기가 긴 후보(${esc(longInc.map(x => x.a.n).join('·'))})가 있어 현장에서 7일 전 식단까지 확인합니다 <span class="small muted">지침 p.53 다.1)①</span></p>` : '';
    // B4: 위반분류 | 경기 전체 | (시군) — 한 줄에 한 분류
    const b4 = B.B4; let b4h;
    if (!b4.up) b4h = lack('이 시설은 점검자료 업종에 해당하지 않습니다(가정집·행사·불명 등).');
    else if (!b4.ok) b4h = lack(`${esc(b4.up)}의 경기 위생 위반 자료가 적어 보여 주지 않습니다.`);
    else b4h = `<table class="br-tbl"><thead><tr><th>위반분류</th><th>경기 전체</th>${b4.sg ? `<th>${esc(C.sigungu)}</th>` : ''}</tr></thead><tbody>`
      + b4.rows.map(x => `<tr><td class="nm">${esc(CLS[x.k] || x.k)}</td><td>${bar(x.p)}<span class="pc">${x.p}%</span></td>${b4.sg ? `<td>${bar(x.sp, 'sg')}<span class="pc">${x.sp}%</span></td>` : ''}</tr>`).join('')
      + `</tbody></table><p class="br-src">합성데이터 · ${b4.sg ? '시군은 30건 이상만' : '경기 전체'}</p>`;
    // B5: 먼저 확인 / 원인물질 후보 1순위로 나눔(12.17. 정함·12.18. 반영: '후보 관련' → B2 제목과 맞춤, 1순위만 보여 핵심만), 조사표 번호는 오른쪽
    const b5row = x => `<li><span class="t">${esc(x.t)}</span><span class="no-tag">${esc((x.note.match(/조사표 [\d-]+/) || [''])[0])}</span>${rb(x.id)}</li>`;
    const b5a = B.B5.filter(x => /^먼저 확인/.test(x.note)), b5b = B.B5.filter(x => !/^먼저 확인/.test(x.note));
    const b5h = `<div class="br-cols"><div><p class="br-grp">먼저 확인 <span>처분 규정 있음</span></p><ul class="br-list">${b5a.map(b5row).join('')}</ul></div>`
      + (b5b.length ? `<div><p class="br-grp is-cand">원인물질 후보 1순위 <span>${esc((b5b[0].note.split(' 후보')[0]))}</span></p><ul class="br-list">${b5b.map(b5row).join('')}</ul></div>` : '') + '</div>';
    // B6: 후보별로 묶어 칩으로
    const byWho = new Map(); B.B6.forEach(x => { const k = x.who.join('·'); byWho.set(k, (byWho.get(k) || []).concat(x)); });
    // 12.18. 묶음 이름을 B2 순위로 짧게: '1·2순위 공통' / '1순위 ○○'(긴 원인균 이름 두 개가 줄바꿈되던 것)
    const rkOf = n => B.B3.findIndex(x => x.a.n === n) + 1;
    const whoLabel = who => { const l = who.split('·'), r = l.map(rkOf); return r.every(Boolean) ? (l.length > 1 ? `${r.join('·')}순위 공통` : `${r[0]}순위 ${l[0]}`) : who; };
    const b6h = B.B6.length ? `<div class="br-samp">${[...byWho].map(([who, l]) => `<div class="br-samp-r"><span class="who" title="${esc(who)}">${esc(whoLabel(who))}</span><span class="chips">${l.map(x => `<span class="br-chip">${esc(x.t)}</span>`).join('')}</span></div>`).join('')}</div>`
      : lack('원인물질 후보가 나오면 후보에 맞춘 검체를 보여 줍니다.');
    // 12.17. 정함·12.18. 반영: 보이는 번호는 화면 순서대로(B1~B6). data-br-sec와 평가 저장의 구역 이름(B2 통계·B3 후보)은 그대로 둠
    let seq = 0;
    const sec = (no, t, sub, body, ch) => `<section class="br-sec" data-br-sec="${no}"><div class="br-sec-h"><span class="no">B${++seq}</span><b>${t}</b>${sub ? `<span class="br-sub-h">${sub}</span>` : ''}${ch || ''}</div>${body}</section>`;
    const n = B.items.length, rated = (st.items || []).filter(x => x.rating && B.items.some(y => y.id === x.id)).length;
    return `<div class="br-top"><p class="br-note">참고 정보 · 원인 판단 아님</p>${RATE_ON ? `<span class="br-count">평가 ${rated}/${n}</span>` : ''}</div>`
      + `<div class="br-main"><h4 class="br-main-h">이번 사건 · 출동 전에 볼 것</h4>`   // 12.18. B1~B4를 한 카드로(참고 묶음과 구분)
      + sec('B1', '사건 조건', '', `<div class="br-cond">${condChips}</div>`)
      + sec('B3', '원인물질 후보', '', b3h + b3x, chip('지침', 'p.63~64'))
      + sec('B5', '현장 중점 확인', '', b5h)
      + sec('B6', '특히 챙길 검체', '', b6h, chip('지침', 'p.58~64')) + `</div>`
      + `<div class="br-ref"><h4 class="br-ref-h">참고 · 같은 시설 유형의 도내 자료</h4>`
      + sec('B2', '도내 비슷한 사건', '', b2h, chip('통계', "확정통계 '15~'25", '경기도 식중독 확정통계 2015~2025'))
      + sec('B4', '이 업종에서 자주 지적된 위생 위반', b4.up ? esc(b4.up) : '', b4h) + `</div>`;
  }
  // 평가 저장: 지금 브리핑에 있는 항목만, 사건 조건은 코드·구간만
  function saveState(c, B) {
    const st = state(c), C = B.cond;
    st.kb = KB.version; st.app = M.APP;
    st.cond = { sigungu: C.sigungu, facility: C.facility, upjong: C.upjong, month: C.month, patientsBand: C.patientsBand, symptoms: C.symptoms, incBand: C.incBand,
      foodCat: (() => { try { return [...new Set(M.foodCats(c.report).map(M.foodCatName))]; } catch (e) { return []; } })() };
    const old = Object.fromEntries((st.items || []).map(x => [x.id, x]));
    st.items = B.items.map(x => ({ id: x.id, sec: x.sec, rank: x.rank, ...(old[x.id] && old[x.id].rating ? { rating: old[x.id].rating, helpful: old[x.id].rating === '도움됨' } : {}) }));
    st.at = Object.assign({}, st.at, { built: ym() });
  }
  let ctx = null;
  function render() { if (!ctx) return; const c = ctx.cur(); const el = document.getElementById('brief'); if (!el || !c) return;
    el.innerHTML = html(c); }
  function mount(o) { ctx = o;
    document.addEventListener('click', e => { const b = e.target.closest('[data-br-r]'); if (!b || !ctx) return; const c = ctx.cur(); if (!c) return;
      const id = b.closest('[data-br-id]').dataset.brId, t = b.dataset.brR, B = build(c); saveState(c, B);
      const it = c.briefing.items.find(x => x.id === id); if (!it) return;
      if (it.rating === t) { delete it.rating; delete it.helpful; } else { it.rating = t; it.helpful = t === '도움됨'; }
      c.briefing.at.rated = ym(); ctx.save(); render(); if (g.toast) g.toast(it.rating ? `평가: ${t}` : '평가를 지웠습니다'); });
    render(); }
  g.Briefing = { RATE_ON, build, cond, inspUpjong, html, render, mount, saveState, CLS_ITEM, CLS };
})(window);
