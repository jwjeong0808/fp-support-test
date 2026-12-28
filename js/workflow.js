/* workflow.js — ③ 환경조사(12.24. 조사표 구성대로 P 먼저 확인 / 1 오염된 원료(용수) / 2 보관 / 3 작업(조리) 공정 / 4 주위 환경, 묶음은 조사표 항목 번호로) 이전(12.7.): P 먼저 확인(처분 규정·바로 확인, 자문 결과) / A 조리식품·식재료 / B 식품용수·환경검체 / C 시설·사람
   - 확인마다 '이상 없음 / 문제 있음'. 문제 있음이면 그 확인에 연결된 조사표 관찰 보기를 고름
   - 원인물질 후보(상위 2개)·사건 섭취식품과 관련된 확인은 위로 올려 강조, 나머지는 '이 묶음 나머지 이상 없음'으로 한 번에
   - 답으로 현장 확인 조사표를 자동 작성: 연결된 확인 중 하나라도 문제 → 기준이탈 O(관찰 결과·문장), 모두 이상 없음 → X·1점
   - 가능성 점수는 O 항목만 담당자가 고름(조사표 확인 단계). 조사표 화면에서 직접 고친 항목(man)은 건드리지 않음
   - 묶음 끝 '수거 대상 정하기' → 조사표 '채취할 것'(tgt) → ④ 검체수거에 모임
   연결 표: kb/workflow.json(지원단 설정, 자문 확인 대상). 근거: 지침 p.53~54, p.57 [그림9], 고시 별지 제2호 뒷면 */
(function (g) {
  const KB = g.KB, W = KB.workflow, D = KB.survey.DETAIL;
  const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const sp = v => String(v || '').split(/\s*[,，]\s*/).map(y => y.trim()).filter(Boolean);
  const NOS = ['1-1', '1-2', '1-3', '2-1', '2-2', '3-1', '3-2', '3-3', '3-4', '3-5', '3-6', '3-7', '4-1', '4-2', '5'];
  const NAME = { '1-1': '원료 구입·처리', '1-2': '원료 입고관리', '1-3': '용수 사용·관리', '2-1': '냉장·냉동 보관', '2-2': '일반 보관', '3-1': '전처리', '3-2': '해동', '3-3': '가열 조리', '3-4': '보존·배식', '3-5': '독성물질 혼입', '3-6': '용기·배관', '3-7': '세척·소독제', '4-1': '작업장 환경', '4-2': '부대시설', '5': '기타' };
  const SCORE = { 1: '가능성 있음(기본값)', 2: '간혹 관측되거나 관련 있는 것으로 보임', 3: '일반적으로 관측되거나 관련 있는 것으로 보임', 4: '항상 관측되고, 관련 있는 것으로 보이며 발견됨' };
  let ctx = null;   // { rec, save, toast, tut, foods }
  const R = () => ctx.rec();
  const fac = () => { try { return ctx.fac ? ctx.fac() : { meal: true, witak: false }; } catch (e) { return { meal: true, witak: false }; } };
  // 이 시설에 해당하는 확인(보존식은 집단급식소만)
  // 12.24. when:'iv4' 확인(메뉴별 식재료 사용내역 일치)은 '조리가 끝나 현장을 볼 수 없음'일 때만(지침 p.53 다.3))
  const iv4 = () => { try { return ((R().checks || {}).iv4 || {}).v === '해당'; } catch (e) { return false; } };
  const CK = () => { const f = fac(), sim = iv4(); return W.CHECKS.filter(c => (!c.meal || f.meal) && (c.when !== 'iv4' || sim)); };
  const blockOf = item => String(item || '')[0];   // 조사표 항목 → 묶음(1 원료·용수, 2 보관, 3 작업공정, 4 주위 환경)
  // 처분 규정(직영 집단급식소 과태료, 자문 2): KB laws PENALTY
  const penOf = c => { const f = fac(); if (!c.pen || !f.meal || f.witak || !g.LAWS) return null; return (g.LAWS.PENALTY || []).find(x => x.key === c.pen) || null; };
  // 답: 업무 순서 화면(r.wf) 또는 ② 기록조사 값(c.rec, 예: 검수조서 rec2 → 조사표 1-2)
  const ans = (r, c) => { if (!c.rec) return (r.wf || {})[c.k]; const v = ((r.checks || {})[c.rec] || {}).v; return !v ? undefined : v === '없음' ? { v: 'bad', opts: c.opts.slice(0, 1) } : { v: 'ok' }; };
  const BLK = { R: '기록조사', P: '먼저 확인', 1: '오염된 원료(용수)', 2: '보관', 3: '작업(조리) 공정', 4: '주위 환경' };

  // 원인물질 후보·섭취식품과 관련된 확인
  function related() {
    let t2 = [], foods = [];
    try { const b = g.AgentUI.build(); t2 = b.t2.map(x => x.a); foods = [...new Set([...(b.o.foods || []), ...(b.o.menuFoods || [])])]; } catch (e) { /* 사건 정보 없음 */ }
    const out = {};
    CK().filter(c => c.b !== 'P').forEach(c => { const why = [];
      const a = t2.filter(x => (c.ag || []).includes(x.k)).map(x => x.n); if (a.length) why.push(a.join('·'));
      if (c.food) { const f = foods.filter(x => new RegExp(c.food).test(x)); if (f.length) why.push(f.slice(0, 2).join('·')); }
      if (why.length) out[c.k] = why.join(' · '); });
    return out;
  }

  // 답 → 조사표 자동 작성
  function derive(r) {
    r.wf = r.wf || {}; r.survey = r.survey || {};
    NOS.forEach(no => {
      const L = CK().filter(c => c.item === no); if (!L.length) return;
      const x = r.survey[no] = r.survey[no] || {}; if (x.man) return;
      const A = L.map(c => ans(r, c)).filter(Boolean), bad = L.filter(c => (ans(r, c) || {}).v === 'bad');
      if (!A.length) { if (x.wf) ['ox', 'score', 'obs', 'text', 'obsId', 'wf'].forEach(k => delete x[k]); return; }
      if (bad.length) {
        const labels = [...new Set(bad.flatMap(c => ans(r, c).opts || []))], memos = bad.map(c => String(ans(r, c).memo || '').trim()).filter(Boolean);   // 12.24. 검증 12: 직접 입력한 관찰 결과
        if (x.ox !== 'O') delete x.score;
        Object.assign(x, { ox: 'O', obs: labels.concat(memos), text: labels.map(l => (D[no].opts.find(o => o[0] === l) || [])[1]).filter(Boolean).concat(memos.map(m => /[.。]$/.test(m) ? m : m + '.')).join(' '), wf: true });
      } else if (A.length === L.length) Object.assign(x, { ox: 'X', score: 1, obs: ['이상 없음'], text: D[no].opts[0][1], wf: true });
      else { if (x.wf) ['ox', 'score', 'obs', 'text', 'obsId'].forEach(k => delete x[k]); x.wf = true; }
      if (x.obs) x.obsId = g.CaseModel.obsIds(no, x.obs); else delete x.obsId;
    });
    return r;
  }
  function commit(f, msg) { const r = R(); r.wf = r.wf || {}; r.survey = r.survey || {}; f(r); derive(r); r.updatedAt = new Date().toISOString(); ctx.save(r);
    if (msg) ctx.toast(msg); renderAll();
    const v = Object.values(r.survey || {}); ctx.tut({ ev: 'survey', n: v.filter(y => y && y.ox && y.score).length, s: v.filter(y => y && y.sample === 'Y').length }); }

  // 묶음 화면
  function rowHTML(c, a, why) {
    const v = a && a.v, sel = (a && a.opts) || [], pen = penOf(c);
    return `<div class="wf-row${why ? ' rel' : ''}${v === 'bad' ? ' is-bad' : v === 'ok' ? ' is-ok' : ''}" data-wf="${c.k}">`
      + `<div class="wf-q"><b>${esc(c.t)}</b>${c.sub ? `<small>${esc(c.sub)}</small>` : ''}`
      + `<span class="wf-meta">${why ? `<span class="wf-rel">후보 관련 ${esc(why)}</span>` : ''}${pen ? `<span class="wf-law" title="${esc(pen.viol)} · ${esc(pen.by)}">${g.LAWS.fineTxt(pen.fine)}(1·2·3차)</span>` : ''}<span class="wf-no">조사표 ${c.item}</span><span class="wf-src">${g.Refs ? g.Refs.linkify(c.src + (pen ? ' · ' + pen.viol.replace('식품위생법 ', '법 ') : '')) : esc(c.src)}</span></span></div>`
      + `<div class="wf-btns"><button type="button" data-wf-v="ok" aria-pressed="${v === 'ok'}">이상 없음</button><button type="button" class="is-alert" data-wf-v="bad" aria-pressed="${v === 'bad'}">문제 있음</button></div>`
      + (v === 'bad' ? `<div class="wf-opts"><span class="wf-opts-h">관찰 결과</span>${c.opts.map(o => `<button type="button" data-wf-o="${esc(o)}" aria-pressed="${sel.includes(o)}">${esc(o)}</button>`).join('')}<input class="free wf-memo" data-wf-memo="${c.k}" value="${esc(a.memo || '')}" placeholder="직접 입력(보기에 없는 관찰 결과)" aria-label="관찰 결과 직접 입력"></div>` : '') + '</div>';
  }
  // 원인물질 후보(상위 2개)에 맞춘 수거 대상: 후보와 맞는 섭취식품 + 후보별 검체(kb workflow AG_SAMPLES, 지침 p.63~64·p.110)
  function candSamples(b) {
    let t2 = [], o = {};
    try { const B = g.AgentUI.build(); t2 = B.t2; o = B.o; } catch (e) { return []; }
    const gw = /지하수/.test(o.water || ''), kid = !!o.kid, m = new Map();
    const add = (t, item, who) => { const x = m.get(t); if (x) { if (!x.who.includes(who)) x.who.push(who); } else m.set(t, { t, item, who: [who] }); };
    t2.forEach(x => { const n = x.a.n;
      (x.fm || []).forEach(f => { if (b === '3') add(f, '3-4', n); if (b === '1') add(f + ' 원재료', '1-1', n); });
      (W.AG_SAMPLES || []).filter(y => y.ag === x.a.k && blockOf(y.item) === b && (!y.gw || gw) && (!y.kid || kid)).forEach(y => add(y.t, y.item, n)); });
    return [...m.values()];
  }
  function sampleHTML(b, r) {
    const cand = candSamples(b), ct = new Set(cand.map(x => x.t));
    const chips = Object.values(W.SAMPLES || {}).flat().filter(x => blockOf(x.item) === b && (x.t !== '보존식' || fac().meal)).map(x => ({ ...x }));   // 보존식은 집단급식소만. 12.24. 묶음은 조사표 항목으로
    ctx.foods().forEach(f => { if (b === '3') chips.push({ t: f, item: '3-4' }); if (b === '1') chips.push({ t: f + ' 원재료', item: '1-1' }); });
    const rest = chips.filter((x, i) => !ct.has(x.t) && chips.findIndex(y => y.t === x.t) === i);
    const has = x => sp(((r.survey || {})[x.item] || {}).tgt).includes(x.t);
    const chip = x => `<button type="button" data-wf-s="${esc(x.t)}" data-wf-si="${x.item}" aria-pressed="${has(x)}"${x.who ? ` title="후보 관련: ${esc(x.who.join('·'))}"` : ''}>${esc(x.t)}</button>`;
    const blk = W.BLOCKS.find(x => x.k === b);
    return `<div class="wf-samp"><div class="wf-samp-h"><b>수거 대상 정하기</b><span>고른 것은 ④ 검체수거에 모임</span></div>`
      + (cand.length ? `<p class="wf-chips-h is-rel">후보 관련 <span>${esc([...new Set(cand.flatMap(x => x.who))].join('·'))}</span></p><div class="wf-chips wf-chips-rel">${cand.map(chip).join('')}</div><p class="wf-chips-h">그 밖의 수거 대상</p>` : '')
      + `<div class="wf-chips">${rest.map(chip).join('')}</div>`
      + `<input class="free wf-samp-in" data-wf-sb="${b}" placeholder="직접 입력 후 Enter">${blk.note ? `<p class="wf-samp-n">${esc(blk.note)}</p>` : ''}</div>`;   // 12.24. 안내 없는 묶음(보관)은 빈 줄 없음
  }
  function render(b) {
    const el = document.getElementById('wf-' + b); if (!el) return;
    const r = R(), wf = r.wf || {}, rel = {},   /* 12.24. 검증 31: 후보 관련 표시 뺌(원인물질 후보와 조사표 항목을 잇는 근거가 약함) */ L = CK().filter(c => c.b === b), blk = W.BLOCKS.find(x => x.k === b);
    const top = L.filter(c => rel[c.k]), rest = L.filter(c => !rel[c.k]);
    const done = L.filter(c => wf[c.k]).length, bad = L.filter(c => (wf[c.k] || {}).v === 'bad').length, left = L.length - done;
    el.innerHTML = `<section class="m-sec wf-sec"><div class="m-sec-h"><h2>${esc(blk.t)}</h2><span class="spacer"></span><span class="src">지침 ${esc(blk.src)}</span></div>`
      + `<p class="wf-sub">${esc(blk.sub)}</p>`
      + (b === '3' ? p54HTML() : '')
      // 12.24. 검증 13: 작업 흐름 순서 그대로(후보 관련 확인은 위로 올리지 않고 표시만)
      + `<div class="wf-grp">${L.map(c => rowHTML(c, wf[c.k], '')).join('')}</div>`
      + `<div class="wf-foot"><span class="wf-prog" id="wf-prog-${b}">${done}/${L.length} 확인${bad ? ` · <b>문제 ${bad}</b>` : ''}</span>`
      + `<button type="button" class="btn btn-s wf-allok" data-wf-allok="${b}"${left ? '' : ' disabled'}>${left === L.length ? '모두' : '나머지'} 이상 없음${left ? ` (${left})` : ''}</button></div>`
      + '</section>';   // 12.24. 검증 33: 수거 대상은 조사표 확인(추정율) 뒤 검체 수거 단계에서(지침 p.58 나.)
  }

  // 12.24. 검증 34: 지침 p.54 [참고] 조리식품별 주요 점검 사항 — 섭취식품·식단을 4가지로 나눠 작업(조리) 공정 위에 보여 줌(예시 음식 이름으로 나눔, 모르면 4가지 모두)
  const P54 = [
    { n: '① 비가열 섭취식품', ex: '샐러드, 겉절이, 오이냉국, 과일 등', re: /샐러드|겉절이|냉국|과일|생채|무침|회$|회무침|김치|쌈|나물/, t: '원료 전처리 과정의 세척·소독 관리, 배식 전 전처리 재료와 조리된 음식의 보관 온도·시간, 배식 과정에서 음식이 제공되는 시간(간격)' },
    { n: '② 가열 조리 후 섭취', ex: '국, 조림, 볶음 등', re: /국$|탕$|찌개|조림|볶음|구이|튀김|전$|찜$|덮밥|카레|짜장|국밥|말이|부침|만두|라면|오믈렛|떡볶이|돈가스|돈까스|스테이크/, t: '음식 중심부 온도, 보관 시설(장소)의 온도·시간 관리' },
    { n: '③ 가열 후 식혀서 제공', ex: '냉면육수, 편육 등', re: /냉면|육수|편육|수육|냉채|족발/, t: '보관 시설(장소)의 온도·시간 관리' },
    { n: '④ 비가열·가열 식재료 혼합', ex: '비빔밥, 쫄면, 초계국수, 회덮밥 등', re: /비빔|쫄면|초계|회덮밥|김밥|샌드위치/, t: '오염 식재료로 인한 교차오염 발생 여부' }];
  function p54HTML() {
    const foods = (ctx && ctx.foods ? ctx.foods() : []).slice(0, 8), hit = P54.map(c => ({ ...c, f: foods.filter(f => { const i = P54.findIndex(x => x.re.test(f)); return P54[i] === c; }) }));
    const show = hit.filter(c => c.f.length), rest = foods.filter(f => !P54.some(x => x.re.test(f)));
    const L = show.length ? show : P54.map(c => ({ ...c, f: [] }));
    return `<div class="wf-p54"><p class="wf-p54-h">조리식품별 주요 점검 <span>지침 p.54 [참고]</span></p><ul>${L.map(c => `<li><b>${esc(c.n)}${c.f.length ? ' · ' + esc(c.f.join(', ')) : ''}</b><span>${esc(c.t)}</span>${c.f.length ? '' : `<small>${esc(c.ex)}</small>`}</li>`).join('')}</ul>`
      + (show.length && rest.length ? `<p class="wf-p54-n">나누지 못한 음식: ${esc(rest.join(', '))}</p>` : '') + '</div>';
  }

  // 조사표 확인(자동 작성 결과): O 항목만 점수, 미확인 항목
  function renderSum() {
    const el = document.getElementById('wf-sum'); if (!el) return;
    const r = R(), sv = r.survey || {}, wf = r.wf || {};
    const O = NOS.filter(no => (sv[no] || {}).ox === 'O'), X = NOS.filter(no => (sv[no] || {}).ox === 'X');
    const open = NOS.filter(no => no !== '5' && !(sv[no] || {}).ox), blockOf = no => (CK().find(c => c.item === no && !ans(r, c)) || CK().find(c => c.item === no) || {}).b;
    const rate = x => x.ox && x.score ? ((x.ox === 'O' ? 2 : 1) * x.score / 8 * 100) : null;
    el.innerHTML = `<div class="wf-sum-h"><b>업무 순서 답으로 작성한 조사표</b><span>기준이탈 ${O.length} · 이상 없음 ${X.length} · 미확인 ${open.length}</span></div>`
      + (O.length ? `<div class="wf-o"><p class="wf-o-h">기준이탈(O) 가능성 점수 <small>O는 모두 채취 대상(25% 이상, 지침 p.58)</small></p>`
        + O.map(no => { const x = sv[no], rt = rate(x);
          return `<div class="wf-o-row" data-wf-score-no="${no}"><div class="wf-o-t"><b>${no} ${NAME[no]}</b>${x.man ? '<span class="wf-man">직접 고침</span>' : ''}<small>${esc((x.obs || []).join(', ') || '관찰 결과 미선택')}</small></div>`
            + `<div class="wf-score">${[1, 2, 3, 4].map(s => `<button type="button" data-wf-score="${s}" aria-pressed="${x.score === s}" title="${SCORE[s]}">${s}</button>`).join('')}</div>`
            + `<span class="wf-rate">${rt == null ? '점수 선택' : rt.toFixed(1) + '%'}</span></div>`; }).join('')
        + `<p class="wf-score-d">1 가능성 있음 · 2 간혹 · 3 일반적으로 · 4 항상 관측되고 발견됨</p></div>` : '')
      + (open.length ? `<div class="wf-open"><p class="wf-o-h">아직 확인 안 한 조사표 항목</p>${open.map(no => `<button type="button" class="wf-open-b" data-wf-go="${blockOf(no)}">${no} ${NAME[no]} <span>${BLK[blockOf(no)] || ''}</span></button>`).join('')}</div>` : '')
      + `<div class="wf-five"><span>5 기타</span><span class="spacer"></span>${(sv['5'] || {}).ox ? `<b>${sv['5'].ox === 'O' ? '기준이탈' : '이상 없음'}</b>` : `<button type="button" class="btn btn-s" data-wf-five>특이사항 없음</button>`}</div>`;
  }
  function renderAll() { ['P', '1', '2', '3', '4'].forEach(render); renderSum(); if (typeof g.svGrid === 'function') try { g.svGrid(); } catch (e) { /* 무시 */ } }

  function setTgt(r, item, t, on) { const x = r.survey[item] = r.survey[item] || {}, L = sp(x.tgt);
    if (on && !L.includes(t)) L.push(t);
    if (!on) { const i = L.indexOf(t); if (i >= 0) L.splice(i, 1); const p = sp(x.loc).filter(y => y !== t || (x.fromCom || []).includes(y)); x.loc = p.join(', '); if (!p.length) delete x.sample; }
    x.tgt = L.join(', '); }
  // 직접 입력한 수거 대상의 조사표 항목: 낱말로 짐작(모르면 그 묶음 대표 항목)
  const guessItem = (b, t) => /용수|물|지하수|저수조|정수기/.test(t) ? '1-3' : /칼|도마|행주|장갑|앞치마|식기|싱크/.test(t) ? '3-1' : /화장실|변기|손잡이|장난감|종사자 ?손/.test(t) ? '4-2' : /냉장|냉동/.test(t) ? '2-1' : /용기/.test(t) ? '3-6' : { 1: '1-1', 2: '2-1', 3: '3-4', 4: '4-2' }[b];

  function bind() {
    document.addEventListener('click', e => {
      const t = e.target;
      const v = t.closest('[data-wf-v]'); if (v) { const k = v.closest('[data-wf]').dataset.wf, c = W.CHECKS.find(x => x.k === k), val = v.dataset.wfV;
        const was = (R().wf || {})[k], undo = was && was.v === val;
        commit(r => { if (undo) delete r.wf[k]; else r.wf[k] = { v: val, opts: val === 'bad' && c.opts.length === 1 ? [c.opts[0]] : [] }; },
          undo ? '선택을 취소했습니다' : val === 'bad' ? `조사표 ${c.item} 기준이탈(O)${c.opts.length > 1 ? ' · 관찰 결과를 고르세요' : ''}${penOf(c) ? ' · 처분 규정 있음' : ''}` : null); return; }
      const o = t.closest('[data-wf-o]'); if (o) { const k = o.closest('[data-wf]').dataset.wf;
        commit(r => { const a = r.wf[k] || { v: 'bad', opts: [] }, l = a.opts || [], x = o.dataset.wfO; a.opts = l.includes(x) ? l.filter(y => y !== x) : l.concat(x); r.wf[k] = a; }); return; }
      const all = t.closest('[data-wf-allok]'); if (all) { const b = all.dataset.wfAllok; let n = 0;
        commit(r => CK().filter(c => c.b === b && !c.rec && !r.wf[c.k]).forEach(c => { r.wf[c.k] = { v: 'ok' }; n++; }));
        // 12.24. 검증 36: 종사자 조사는 환경조사 앞 단계에서 따로 입력(나머지 이상 없음이 종사자 답을 채우지 않음)
        ctx.toast(`나머지 ${n}개를 이상 없음으로 했습니다`); return; }
      const s = t.closest('[data-wf-s]'); if (s) { const on = s.getAttribute('aria-pressed') !== 'true';
        commit(r => setTgt(r, s.dataset.wfSi, s.dataset.wfS, on), on ? `${s.dataset.wfS} → 수거 대상(조사표 ${s.dataset.wfSi})` : null); return; }
      const sc = t.closest('[data-wf-score]'); if (sc) { const no = sc.closest('[data-wf-score-no]').dataset.wfScoreNo;
        commit(r => { r.survey[no].score = +sc.dataset.wfScore; }, `조사표 ${no} 가능성 ${sc.dataset.wfScore}점`); return; }
      const go = t.closest('[data-wf-go]'); if (go && g.goStep && g.stepIdx) { const st = { R: 'rec' }[go.dataset.wfGo] || 'wf' + go.dataset.wfGo; g.goStep(g.stepIdx(st)); return; }
      if (t.closest('[data-wf-five]')) commit(r => { r.survey['5'] = Object.assign(r.survey['5'] || {}, { ox: 'X', score: 1, obs: ['이상 없음'], text: D['5'].opts[0][1], obsId: g.CaseModel.obsIds('5', ['이상 없음']) }); });
    });
    // 12.24. 검증 12: '문제 있음' 관찰 결과 직접 입력 → 조사표 관찰 결과·문장에 더함
    document.addEventListener('change', e => { const m = e.target.closest && e.target.closest('[data-wf-memo]'); if (!m) return; const k = m.dataset.wfMemo, v = m.value.trim();
      if (String(((R().wf || {})[k] || {}).memo || '') === v) return;   // 바뀐 것이 없으면 그대로(blur 중 다시 그리지 않음)
      setTimeout(() => commit(r => { const a = r.wf[k] || { v: 'bad', opts: [] }; if (v) a.memo = v; else delete a.memo; r.wf[k] = a; }, v ? '관찰 결과를 조사표에 더했습니다' : null), 0); });
    document.addEventListener('keydown', e => { const i = e.target.closest && e.target.closest('[data-wf-sb]'); if (!i || e.key !== 'Enter') return;
      const t = i.value.trim(); if (!t) return; const item = guessItem(i.dataset.wfSb, t);
      commit(r => setTgt(r, item, t, true), `${t} → 수거 대상(조사표 ${item})`); });
  }
  g.Workflow = { mount(c) { ctx = c; bind(); const r = R(); if (r && Object.keys(r.wf || {}).length) { derive(r); ctx.save(r); } renderAll(); }, render: renderAll, derive, related, candSamples, NOS };
})(window);
