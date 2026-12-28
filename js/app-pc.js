/* app-pc.js — PC 화면 ① 출동 전 (F01·F03·F04) + 사건 전환·자동 저장
   ② 보고서 탭(파일 불러오기·대조·보고서)은 index.html 안 스크립트 */
(function () {
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const M = CaseModel;
  let cur = null, saveTimer = null;
  const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ---------- 공통 ----------
  let tt; window.toast = function (t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('show'), 1800); };
  // 저장 상태: 저장 중 / 저장됨(시각) / 저장 실패(다시 시도) — 색만이 아니라 글자로 구분(12.8. UI 개편)
  const saveSt = (st, t) => { const el = $('#save-state'); if (!el) return; el.dataset.state = st; el.textContent = t; };
  function saveSoon() {
    clearTimeout(saveTimer);
    saveSt('saving', '저장 중…');
    saveTimer = setTimeout(async () => {
      try { await Store.put(cur); } catch (e) { saveSt('error', '저장 실패 · 다시 시도'); toast('저장하지 못했습니다. 다시 시도하세요.'); return; }
      const d = new Date();
      saveSt('saved', `저장됨 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
      refreshSwitch();
    }, 300);
  }
  document.addEventListener('click', e => { if (e.target.closest('#save-state[data-state="error"]')) saveSoon(); });

  // ---------- 사건 전환 ----------
  const TRASH = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg>';
  // 12.18. 사건 번호(화면 표시용): 연도-시군-순번(예 2026-수원-012). 저장 키(caseId)는 따로 그대로 둠
  const sgShort = sg => String(sg || '').replace(/(특별자치)?(시|군)$/, '') || '시군미정';
  async function assignNo(c, list) {
    const y = String(c.createdAt || new Date().toISOString()).slice(0, 4), pre = `${y}-${sgShort(c.sigungu)}-`;
    if (c.caseNo && c.caseNo.startsWith(pre)) return false;
    const all = list || await Store.list();
    const max = all.filter(x => x.caseId !== c.caseId && String(x.caseNo || '').startsWith(pre)).reduce((m, x) => Math.max(m, +x.caseNo.slice(pre.length) || 0), 0);
    c.caseNo = pre + String(max + 1).padStart(3, '0'); return true;
  }
  // 번호가 없는 예전 사건은 만든 순서대로 번호를 붙임
  async function ensureNos() {
    const all = (await Store.list()).sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
    for (const c of all) { const x = cur && cur.caseId === c.caseId ? cur : c; if (await assignNo(x, all)) { c.caseNo = x.caseNo; await Store.put(x); } }
  }
  async function refreshSwitch() {
    const list = (await Store.list()).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    $('#case-name').textContent = cur ? (cur.caseNo ? cur.caseNo + ' · ' : '사건 ') + M.label(cur) : '사건 없음';
    $('#case-count').textContent = `진행 중 ${list.length}건`;
    const menu = $('#case-menu');
    menu.innerHTML = list.map(c => `<div class="case-row"><button data-id="${c.caseId}" class="${cur && c.caseId === cur.caseId ? 'on' : ''}">${M.label(c)}${c.status === '마무리' ? ' · 마무리' : ''}</button><button class="case-del" data-del="${c.caseId}" aria-label="사건 ${M.label(c)} 지우기" title="이 사건 지우기">${TRASH}</button></div>`).join('')
      + `<hr><button data-act="new">+ 새 사건 접수</button>`;
  }
  $('#case-btn').addEventListener('click', e => { e.stopPropagation(); $('#case-menu').classList.toggle('open'); });
  document.addEventListener('click', () => $('#case-menu').classList.remove('open'));
  $('#case-menu').addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.id) await openCase(await Store.get(b.dataset.id));
    if (b.dataset.del) { e.stopPropagation(); await delCase(b.dataset.del); }
  });
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-act="new"]'); if (!b) return;
    const c = M.newCase(SG); await assignNo(c); await Store.put(c); await openCase(c); if (window.plGo) plGo('p1');   // 12.18. 새 사건은 바로 사건 정보로
    toast(SG ? '새 사건을 접수했습니다' : '새 사건을 접수했습니다. 위에서 소속 시군을 고르세요');
  });

  const started = () => { try { return sessionStorage.getItem('fp-started') === '1'; } catch (e) { return true; } };
  const markStarted = () => { try { sessionStorage.setItem('fp-started', '1'); } catch (e) { /* 무시 */ } };
  document.addEventListener('click', e => { if (e.target.closest('[data-act="new"], [data-tut-start], #tut-start, #case-menu [data-id]')) markStarted(); }, true);
  document.addEventListener('click', e => { if (e.target.closest('[data-act="cont"]')) { markStarted(); openCase(cur); } });
  // ② 보고서 탭(index.html 안 스크립트)이 사건 기록을 읽고 저장할 때 쓰는 통로
  window.CaseAPI = { get cur() { return cur; }, save: () => cur && saveSoon(),
    // 연습 모드(js/tutorial.js): 연습 사건 만들기·지우기
    // 12.18. 보고서 '예시 사건으로 해 보기'(시연용): 사건이 없을 때 새 사건을 접수해 학교 가상 사건으로 채움
    async createExample() { const c = M.newCase(SG); await assignNo(c); await Store.put(c); try { sessionStorage.setItem('fp-started', '1'); } catch (e) { /* 무시 */ } await openCase(c); applyReport(ReportParser.SAMPLES.SCH.text); return c; },
    async createPractice() { const c = M.newCase(SG); c.practice = true; await assignNo(c); await Store.put(c); await openCase(c); return c; },
    // 사건 ID로 사건 열기(12.8. 보고서 1단계용으로 만듦, 12.18. 그 단계는 삭제)
    async open(id) { const c = await Store.get(id); if (c) await openCase(c); return c; },
    list: () => Store.list(),
    del: id => delCase(id),   // 12.18. 사건 조회 목록의 지우기
    ensureNos: () => ensureNos(),
    async removeCur() { if (!cur) return; await Store.remove(cur.caseId); const rest = await Store.list(); await openCase(rest[0] || null); },
    applySample: code => applyReport(ReportParser.SAMPLES[code].text),
    // 휴대폰 '사건 정보 확인'에서 고친 값(현장 기록 info)을 사건 정보에 반영
    setPre(obj) { if (!cur) return; Object.assign(cur.pre, obj); render(); saveSoon(); },
    setReport(obj, src) { if (!cur) return; Object.entries(obj).forEach(([k, v]) => { cur.report[k] = v; cur.reportSource[k] = src || 'manual'; if (k === 'bizType') { const bz = M.BIZ_TYPES.find(x => x.code === v); cur.report.industry = bz ? bz.group : ''; } }); render(); saveSoon(); } };   // src 'ai': AI 안내 창에서 채운 칸(12.8. 디자인 개편)
  async function openCase(c) {
    if (c && M.upgrade(c)) await Store.put(c);   // 예전 판(schema 1) 사건 → case-2로 올려 저장(작업 B)
    cur = c;
    if (window.onCaseOpen) window.onCaseOpen(c);
    await Store.setMeta('lastCase', c ? c.caseId : null);
    // 12.18. 시작 화면 삭제: 처음 열면 사건 조회(showStart). 사건이 없으면 출동 전에 '사건이 없습니다' 칸
    $('#nocase').hidden = !!c; $('#work').hidden = !c;
    if (c) render();
    refreshSwitch();
  }

  // ---------- ① 폼 ----------
  // 시설 종류(④-1)를 고르면 그 아래 시설상세(④-2)만 보인다
  $('#facility').innerHTML = '<option value="">선택</option>' + M.FACILITIES.map(f => `<option>${f}</option>`).join('');
  function fillDetail(fac, code) {
    const list = M.BIZ_TYPES.filter(b => b.group === fac);
    $('[data-f="bizType"]').innerHTML = (fac ? '<option value="">선택</option>' : '<option value="">시설 종류 먼저 선택</option>') + list.map(b => `<option value="${b.code}">${b.label}</option>`).join('');
    $('[data-f="bizType"]').disabled = !fac;
    $('[data-f="bizType"]').value = code || '';
  }
  $('#facility').addEventListener('change', e => {
    const fac = e.target.value, list = M.BIZ_TYPES.filter(b => b.group === fac);
    fillDetail(fac, list.length === 1 ? list[0].code : '');           // 보기가 하나뿐이면 바로 고름
    $('[data-f="bizType"]').dispatchEvent(new Event('input', { bubbles: true }));
  });
  // 업종([별표 14]): 영업소일 때만. 집단급식소는 급식방법 '위탁'이면 위탁급식영업으로 봄(가정집은 해당 없음)
  function fillUpjong(r) {
    const b = M.BIZ_TYPES.find(x => x.code === r.bizType), g = b ? b.group : $('#facility').value;
    const list = g === '식품접객업' ? LAWS.UPJONG.filter(u => /^8/.test(u.k)) : g === '기타' ? LAWS.UPJONG : [];
    $('#upjong-l').hidden = !list.length;
    if (!list.length) { if (r.upjong) r.upjong = ''; $('[data-f="upjong"]').innerHTML = ''; return; }
    if (r.upjong && !list.some(u => u.k === r.upjong)) r.upjong = '';
    if (!r.upjong && r.bizType === 'RES') r.upjong = '8a';
    $('[data-f="upjong"]').innerHTML = `<option value="">${g === '기타' ? '영업소 아님 · 모름' : '모름'}</option>` + list.map(u => `<option value="${u.k}">${u.n}</option>`).join('');
    $('[data-f="upjong"]').value = r.upjong || '';
  }
  $('[data-f="water"]').innerHTML = '<option value="">선택</option>' + M.WATER.map(w => `<option>${w}</option>`).join('');
  $('[data-f="symptoms"]').innerHTML = M.SYMPTOMS.map(s => `<label class="chk"><input type="checkbox" value="${s}">${s}</label>`).join('');

  // 일시 칸: 날짜·시간 선택(datetime-local). 저장 형식은 그대로 'YYYY-MM-DD HH:MM'
  const DT = ['firstSymptomAt', 'reportedAt', 'investigatedAt', 'mealAt'];
  const toDT = v => { const m = String(v || '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/); if (!m) return ''; const z = x => String(x).padStart(2, '0'); return `${m[1]}-${z(m[2])}-${z(m[3])}T${z(m[4] || 0)}:${m[5] || '00'}`; };
  // 섭취식품: 한 칸에 하나. 마지막에 늘 빈 칸 하나. 쉼표로 붙여 넣으면 칸으로 나눔
  const foodRow = t => `<span class="food-row"><input class="food-in" value="${esc(t)}" placeholder="${t ? '' : '식품 이름'}" aria-label="섭취식품"><button type="button" class="food-x" data-food-x tabindex="-1"${t ? '' : ' hidden'}>삭제</button></span>`;
  function foodRows(el, v) { el.innerHTML = [...v, ''].map(foodRow).join(''); }
  const foodsOf = el => $$('.food-in', el).flatMap(i => i.value.split(/[,，]/)).map(x => x.trim()).filter(Boolean);
  const WANT = ['bizType', 'water', 'foods', 'firstSymptomAt', 'symptoms'];   // 필수 항목: 출동 준비·원인물질 후보에 쓰는 칸(섭취자·환자 수는 보고서 단계에서 채움)
  function render() {
    const r = cur.report, src = cur.reportSource || {};
    $$('#form [data-f]').forEach(el => {
      const f = el.dataset.f; let v = r[f];
      if (f === 'symptoms') $$('input', el).forEach(i => i.checked = (v || []).includes(i.value));
      else if (f === 'foods') foodRows(el, v || []);
      else if (DT.includes(f)) el.value = toDT(v);
      else if (f === 'menu') el.value = (v || []).join('\n');
      else if (f === 'bizType') { const b = M.BIZ_TYPES.find(x => x.code === v); $('#facility').value = b ? b.group : (r.industry || ''); fillDetail($('#facility').value, v); }
      else if (f === 'upjong') { fillUpjong(r); return; }
      else el.value = v ?? '';
      const lab = el.closest('label');
      lab.classList.toggle('is-auto', src[f] === 'auto');
      lab.classList.toggle('is-ai', src[f] === 'ai');
      const empty = f === 'symptoms' || f === 'foods' ? !(v || []).length : (v === '' || v === null || v === undefined);
      lab.classList.toggle('is-missing', WANT.includes(f) && empty);
    });
    // 사전 정보: 집단급식소·도시락일 때만
    $('#step-pre').hidden = !M.isMeal(M.BIZ_TYPES.find(b => b.code === r.bizType));
    $$('#mealType button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === cur.pre.mealType));
    $('#dorm-l').hidden = r.bizType !== 'SCH'; $$('#dorm button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === cur.pre.dorm));   // 12.24. 기숙사 학교(사전 정보)
    $$('[data-p]').forEach(i => i.value = cur.pre[i.dataset.p] ?? '');
    renderFoodCat(); renderTeam(); renderPrep(); renderAside(); showIncub();
    if (window.syncFacTiles) syncFacTiles();   // 12.18. 시설 종류 타일
  }
  // 잠복기 표시(공통 섭취 일시 칸 아래)
  function showIncub() {
    const el = $('#incub-v'); if (!el) return;
    const h = M.incubation(cur.report);
    el.textContent = h != null ? `잠복기 ${h < 48 ? h + '시간' : Math.round(h / 24 * 10) / 10 + '일'} (최초 증상까지)` : (cur.report.mealAt && !cur.report.firstSymptomAt ? '최초 증상 ①을 넣으면 잠복기를 계산합니다' : '');
  }
  function renderDerived() {
    const r = cur.report;
    $('#step-pre').hidden = !M.isMeal(M.BIZ_TYPES.find(b => b.code === r.bizType));
    fillUpjong(r);
    renderTeam(); renderPrep(); renderAside();
  }
  function teamHTML() {
    const t = M.teamRule(cur);
    if (!t) return '';
    return `<div class="team-box${t.guide.joint ? ' is-joint' : ''}">
      <div class="team-v"><strong>${t.guide.text}</strong><button class="chip chip-guide" data-toast="지침 p.50 나. 원인·역학조사반 구성"><i>지침</i><span>p.50 나.</span></button></div>
      <details class="team-more"><summary>${t.guide.joint ? '다수 시설·동일 식재료로 확산 가능할 때' : '여러 시·군·구 동시 발생·확산 위험(음식점 10인 이상, 입원 5인 이상 등)일 때'} 조사반</summary>
        <ul>${t.more.map(([k, v]) => `<li><b>${k}</b><br>${v}</li>`).join('')}</ul></details>
    </div>`;
  }
  function renderTeam() { $('#team').innerHTML = ''; }
  // 검체 채취 퀵 가이드 영상: 프로토타입 폴더 안 video 폴더의 파일을 이 화면에서 재생(홈페이지 게시 뒤에는 게시 주소로 바꿈)
  const VIDEO_FILE = 'video/식중독 원인조사 검체 채취 퀵 가이드.mp4';
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-video]')) return;
    const dlg = $('#sheet-video'), v = $('#video-el'), msg = $('#video-msg');
    msg.hidden = true; v.hidden = false;
    if (!v.getAttribute('src')) v.src = encodeURI(VIDEO_FILE);
    dlg.showModal(); v.play().catch(() => {});
  });
  $('#video-el').addEventListener('error', () => { $('#video-el').hidden = true; $('#video-msg').hidden = false; });
  $('#sheet-video').addEventListener('close', () => $('#video-el').pause());
  // 출동 전 인쇄용 빈 서식(검체검사 의뢰서 등)
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-blank]'); if (!b) return; e.preventDefault();
    window.makeHwpx(b.dataset.blank, { vals: {}, lists: {} }, b.dataset.name, '빈 서식을 내려받았습니다. 한글에서 열어 인쇄하세요');
  });
  // 출동 전 인쇄용 빈 조사표: 장소마다 한 파일(장소는 파일 이름으로 구분)
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-print-place]'); if (!b || !cur) return;
    const k = +b.dataset.printPlace;
    window.makeHwpx('TPL_SURVEY', { vals: {}, lists: {} },
      `현장확인조사표_사건${cur.caseId}_장소${k + 1}.hwpx`, '빈 조사표를 내려받았습니다. 한글에서 열어 인쇄하세요');
  });
  const openGroups = {};   // 사용자가 접거나 편 상태를 기억
  function renderPrep() {
    if (!cur.prep.checks) cur.prep.checks = {};
    const ck = cur.prep.checks, groups = M.prepList(cur);
    let all = 0, done = 0;
    const bar = (d, n) => n ? `<span class="pbar" role="progressbar" aria-valuemin="0" aria-valuenow="${d}" aria-valuemax="${n}" aria-label="완료 ${d}/${n}"><i style="width:${Math.round(d / n * 100)}%"></i></span>` : '';   // 12.8. 진행률 막대(개수와 함께)
    // 12.18. 근거는 묶음 제목 오른쪽에 한 번씩(누르면 그 근거를 쓰는 항목 이름)
    const refChips = items => { const refs = new Map();
      items.forEach(i => (i.law ? [i.src] : String(i.src || '').split('·').map(x => x.trim()).map(x => /^p\./.test(x) ? x : 'p.' + x)).filter(x => x && x !== 'p.').forEach(x => { const k = (i.law ? 'L|' : 'G|') + x; refs.set(k, (refs.get(k) || []).concat(i.label.replace(/\(.*?\)/g, '').trim())); }));
      return [...refs].sort((a, b) => (a[0][0] === b[0][0] ? a[0].localeCompare(b[0], 'ko', { numeric: true }) : a[0][0] === 'L' ? -1 : 1)).map(([k, ls]) => { const [t, x] = k.split('|');
        return t === 'L' ? `<button class="chip chip-law" type="button" data-toast="${esc(x)}(증표·조사 서류 제시) · ${esc(ls.join(' / '))}"><i>법령</i><span>${esc(x.replace(/^식품위생법 /, '법 '))}</span></button>`
          : `<button class="chip chip-guide" type="button" data-toast="표준업무 지침 ${esc(x)} · ${esc(ls.join(' / '))}"><i>지침</i><span>${esc(x)}</span></button>`; }).join(''); };
    const itemHTML = i => `<label class="prep-i ${ck[i.id] ? 'is-done' : ''}"${i.kbId ? ` data-fb="${i.kbId}"` : ''}><input type="checkbox" data-ck="${i.id}" ${ck[i.id] ? 'checked' : ''}>
        <span class="t"><span class="lb">${i.label}</span>${i.script ? ` <button class="script-btn" data-sheet="${i.script}">전화 응대 문구</button>` : ''}${i.dl ? (i.dl.tpl ? ` <button type="button" class="btn btn-s" style="margin-left:6px" data-blank="${i.dl.tpl}" data-name="${i.dl.name}">${i.dl.label}</button>` : ` <a class="btn btn-s" style="margin-left:6px" href="${i.dl.href}" download="${i.dl.name}">${i.dl.label}</a>`) : ''}${i.desc ? `<span class="d">${i.desc}</span>` : ''}</span></label>`;
    // 조사 장소(12.7.): 장소를 더하면 사전 확인·현장 화면이 장소별로 생김
    const placeHTML = `<div class="prep-places"><div class="stack">${cur.places.map((p, k) => `<div class="place"><span class="no">${k + 1}</span><div><strong>${p.kind}</strong></div><span class="spacer"></span>${cur.places.length > 1 ? `<button class="btn btn-s btn-ico" type="button" data-qr-go="${k + 1}" title="이 장소 현장 화면 열기"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/></svg>현장 조사</button>` : ''}${k ? `<button class="btn btn-s btn-ghost" data-del-place="${p.placeId}">빼기</button>` : ''}</div>`).join('')}</div>`
      + `<div class="place-add"><select id="new-place" class="btn" aria-label="추가할 장소 종류">${M.PLACE_KINDS.slice(1).map(k => `<option>${k}</option>`).join('')}</select><button class="btn" id="btn-add-place">장소 추가</button></div></div>`;
    $('#prep').innerHTML = groups.map((g, gi) => {
      const n = g.items.length, d = g.items.filter(i => ck[i.id]).length; all += n; done += d;
      const head = `<h4 class="fsec-h prep-h" id="prep-h-${g.id}"><span class="fsec-n">${gi + 1}</span>${g.title}<span class="cnt ${d === n ? 'done' : ''}">${d}/${n}</span>${bar(d, n)}<span class="prep-refs${g.id === 'kit' ? ' kit-refs' : ''}">${refChips(g.items)}</span></h4>`;
      const top = g.team ? teamHTML() : g.places ? placeHTML : '';
      const video = g.id === 'kit' ? `<div class="video-row"><button class="btn btn-s" data-video>검체 채취 영상 보기</button></div>` : '';
      return `<section class="fsec prep-sec${g.id === 'kit' ? ' kit-card' : ''}" data-g="${g.id}" aria-labelledby="prep-h-${g.id}">${head}<div class="prep-body">${top}<div class="items${g.id === 'kit' ? ' kit-grid' : ''}">${g.items.map(itemHTML).join('')}</div>${video}</div></section>`;
    }).join('');
    // 오른쪽 '서식 받기'(12.7. 작업 G): 피조사자에게 주거나 보여 주는 서류는 위, 조사표·의뢰서 빈 서식은 '비상용'(휴대폰 입력이 원본)
    $('#forms').innerHTML = `<div class="dl"><div class="t"><b>수거(압류)증</b><span>시행규칙 별지 제16호서식 · PDF</span></div><a class="btn btn-s" href="docs/form16-sugeojeung.pdf" download="수거(압류)증_식품위생법시행규칙_별지제16호서식.pdf">받기</a></div>`
      + `<div class="dl"><div class="t"><b>출입·검사·수거 등 안내</b><span>감시원증과 함께 제시하는 조사 서류 · 식품안전관리지침 p.223 · HWPX</span></div><button class="btn btn-s" type="button" data-blank="TPL_N22" data-name="출입검사수거_등_안내.hwpx">받기</button></div>`
      + `<div class="dl"><div class="t"><b>압류·폐기처분 등 안내</b><span>압류·폐기할 때 제시 · 식품안전관리지침 p.224 · HWPX</span></div><button class="btn btn-s" type="button" data-blank="TPL_N72" data-name="압류폐기처분_등_안내.hwpx">받기</button></div>`
      + `<details class="forms-emg" id="forms-emg"><summary>비상용 빈 서식 <span class="small muted">휴대폰을 쓸 수 없을 때</span></summary>`
      + cur.places.map((p, k) => `<div class="dl"><div class="t"><b>현장 확인 조사표</b><span>${cur.places.length > 1 ? '장소 ' + (k + 1) + ' ' + p.kind + ' · ' : ''}별지 제2호 앞·뒷면 · 인쇄용 · HWPX</span></div><button class="btn btn-s" data-print-place="${k}">받기</button></div>`).join('')
      + `<div class="dl"><div class="t"><b>식중독 검체검사 의뢰서</b><span>서식 2-2-3 · 빈 서식 · HWPX</span></div><button class="btn btn-s" type="button" data-blank="TPL_223" data-name="빈_검체검사의뢰서.hwpx">받기</button></div>`
      + `<p class="small muted" style="margin:6px 2px 0">종이에 적은 조사표는 ② 보고서 1단계 '현장 기록 확인' 표의 '수정'으로 바로 입력합니다.</p></details>`;
    const tot = $('#prep-total'); tot.textContent = `준비 ${done}/${all}`; tot.classList.toggle('done', done === all);
  }
  $('#prep').addEventListener('toggle', e => { if (e.target.matches('.prep-g')) openGroups[e.target.dataset.g] = e.target.open; }, true);
  $('#prep').addEventListener('change', e => {
    const i = e.target.closest('[data-ck]'); if (!i) return;
    cur.prep.checks[i.dataset.ck] = i.checked; renderPrep(); saveSoon();
  });
  $('#prep').addEventListener('click', e => {
    if (e.target.closest('#btn-add-place')) {
      const cnt = () => M.prepList(cur).reduce((m, g) => m + g.items.length, 0), n0 = cnt(), kind = $('#new-place').value;
      cur.places.push({ placeId: 'P' + (Math.max(...cur.places.map(p => +p.placeId.slice(1))) + 1), kind, sigungu: cur.sigungu || '', device: '', exportedAt: '', confirmedAt: '' });
      const n1 = cnt();
      renderPrep(); renderAside(); saveSoon(); toast(`${kind} 추가${n1 > n0 ? ` · 준비 항목 ${n1 - n0}개 늘어남` : ''} · 장소별 현장 화면 생김`);
    }
    const b = e.target.closest('[data-del-place]');
    if (b) { cur.places = cur.places.filter(p => p.placeId !== b.dataset.delPlace); renderPrep(); renderAside(); saveSoon(); }
  });
  // 장소별 현장 화면(12.7. 작업 H → 12.8. QR 삭제, '현장 화면 열기' 단추. 서버 구축 시 삭제): 장소가 하나여도 장소 번호를 넣음
  let qrPl = 1;
  document.addEventListener('click', e => { const b = e.target.closest('[data-qr-pl]'); if (!b || !cur) return; qrPl = +b.dataset.qrPl; renderAside(); });
  // 12.18. 조사 장소 줄의 '현장 조사': 그 장소의 현장 화면을 바로 엶
  document.addEventListener('click', e => { const b = e.target.closest('[data-qr-go]'); if (!b || !cur) return; qrPl = +b.dataset.qrGo; renderAside(); if (window.goField) goField(qrPl); });   // 12.22. 메뉴 '2 현장조사'의 그 장소로
  function renderAside() {
    if (qrPl > cur.places.length) qrPl = 1;
    const many = cur.places.length > 1, P = cur.places[qrPl - 1];
    $('#qr-places').hidden = !many;
    $('#qr-places').innerHTML = cur.places.map((p, k) => `<button type="button" data-qr-pl="${k + 1}" aria-pressed="${k + 1 === qrPl}">장소 ${'①②③④⑤⑥⑦⑧⑨'[k] || k + 1} ${esc(p.kind)}</button>`).join('');
    $('#qr-for').innerHTML = many ? `<b>장소 ${'①②③④⑤⑥⑦⑧⑨'[qrPl - 1] || qrPl} ${esc(P.kind)}</b> 현장 화면${P.sigungu && P.sigungu !== cur.sigungu ? ' · ' + esc(P.sigungu) : ''}` : '';
    $('#m-preview').href = 'm.html' + M.qrHash(cur, qrPl); $('#m-preview').dataset.pl = qrPl;   // 12.22. 겹쳐 보기 삭제 → 누르면 메뉴 '2 현장조사'(본문 안 현장 화면). 주소는 같은 현장 화면 주소(참고용)
    if (window.renderFieldMenu) renderFieldMenu();
    $('#m-preview').textContent = many ? `현장 조사 · 장소 ${'①②③④⑤⑥⑦⑧⑨'[qrPl - 1] || qrPl} →` : '현장 조사 →';   // 12.18. 출동 준비 다음 단추 = 현장 화면 열기
  }

  // 입력 → 저장 (직접 고친 칸은 ‘직접 입력’으로 바뀜)
  $('#form').addEventListener('input', e => {
    const el = e.target.closest('[data-f]') || e.target.closest('.checks'); if (!el) return;
    const holder = e.target.closest('[data-f]'); const f = holder.dataset.f; const r = cur.report;
    if (f === 'symptoms') r.symptoms = $$('input:checked', holder).map(i => i.value);
    else if (f === 'foods') { r.foods = foodsOf(holder);
      const ins = $$('.food-in', holder), i = e.target;
      if (/[,，]/.test(i.value)) { foodRows(holder, r.foods); const l = $$('.food-in', holder); l[l.length - 1].focus(); }
      else { const row = i.closest('.food-row'); if (row) row.querySelector('.food-x').hidden = !i.value.trim();
        if (i === ins[ins.length - 1] && i.value.trim()) holder.insertAdjacentHTML('beforeend', foodRow('')); } }
    else if (DT.includes(f)) r[f] = holder.value.replace('T', ' ');
    else if (f === 'menu') r.menu = holder.value.split('\n').map(s => s.trim()).filter(Boolean);
    else if (['consumers', 'patients', 'deaths'].includes(f)) r[f] = holder.value === '' ? null : Number(holder.value);
    else r[f] = holder.value;
    if (f === 'bizType') { const b = M.BIZ_TYPES.find(x => x.code === r.bizType); r.industry = b ? b.group : $('#facility').value; }
    cur.reportSource[f] = 'manual';
    holder.closest('label').classList.remove('is-auto', 'is-ai');
    const empty = f === 'symptoms' || f === 'foods' ? !r[f].length : (r[f] === '' || r[f] === null);
    holder.closest('label').classList.toggle('is-missing', WANT.includes(f) && empty);
    if (f === 'foods') renderFoodCat();
    if (['bizType', 'patients', 'water', 'foods'].includes(f)) renderDerived();
    if (['mealAt', 'firstSymptomAt', 'symptoms'].includes(f)) { showIncub(); renderAside(); }
    saveSoon();
  });
  // 섭취식품 칸: 삭제, Enter로 다음 칸
  $('#form').addEventListener('click', e => { const x = e.target.closest('[data-food-x]'); if (!x) return; e.preventDefault();
    const L = x.closest('.food-list'); x.closest('.food-row').remove(); $('.food-in', L).dispatchEvent(new Event('input', { bubbles: true })); });
  $('#form').addEventListener('keydown', e => { const i = e.target.closest('.food-in'); if (!i || e.key !== 'Enter') return; e.preventDefault();
    const l = $$('.food-in', i.closest('.food-list')), n = l[l.indexOf(i) + 1]; if (n) n.focus(); });
  $$('#mealType button').forEach(b => b.addEventListener('click', () => { cur.pre.mealType = cur.pre.mealType === b.dataset.v ? '' : b.dataset.v; render(); saveSoon(); }));
  $$('#dorm button').forEach(b => b.addEventListener('click', () => { cur.pre.dorm = cur.pre.dorm === b.dataset.v ? '' : b.dataset.v; render(); saveSoon(); }));
  $$('[data-p]').forEach(i => i.addEventListener('input', () => { cur.pre[i.dataset.p] = i.value === '' ? null : Number(i.value); saveSoon(); }));

  // 시험용 가상 사건
  $$('[data-sample]').forEach(b => b.addEventListener('click', () => {
    const smp = ReportParser.SAMPLES[b.dataset.sample];
    applyReport(smp.text);
    toast(`시연용 가상 사건(${smp.label})으로 채웠습니다`);
  }));
  // 12.4.: 보고관리시스템 화면 붙여넣기는 삭제(급히 출동하면 보고관리시스템을 쓰지 못하므로 사건 정보 칸에 바로 입력). 시험용 가상 사건만 같은 읽기 함수로 채움
  function applyReport(text) {
    const res = ReportParser.parse(text);
    // 붙여넣기에서 읽었던 값은 새 발생보고로 바꾼다(직접 고친 칸은 유지)
    Object.keys(cur.reportSource).forEach(k => { if (cur.reportSource[k] === 'auto' && !(k in res.data)) { cur.report[k] = Array.isArray(cur.report[k]) ? [] : (typeof cur.report[k] === 'number' ? null : ''); delete cur.reportSource[k]; } });
    // 새 발생보고의 업태가 집단급식소·도시락이 아니면 사전 정보(급식방법·인원·조리종사자)는 쓰지 않으므로 비운다
    const nb = M.BIZ_TYPES.find(x => x.code === res.data.bizType);
    if (res.data.bizType && !M.isMeal(nb)) cur.pre = { mealType: '', servings: null, cooks: null };
    Object.entries(res.data).forEach(([k, v]) => {
      if (k === 'mealType') { cur.pre.mealType = v; return; }   // 급식방법은 사전 정보 칸으로
      cur.report[k] = v; cur.reportSource[k] = 'auto';
    });
    const b = M.BIZ_TYPES.find(x => x.code === cur.report.bizType); cur.report.industry = b ? b.group : '';
    render(); saveSoon();
    return res;
  }


  // 사건 지우기: 머리줄 '사건 ▾' 목록의 휴지통 단추
  async function delCase(id) {
    const c = await Store.get(id); if (!c) return;
    if (!confirm(`사건 ${M.label(c)} 기록을 지웁니다. 보고관리시스템에 올린 뒤 지우세요. 되돌릴 수 없습니다.` + FILES_NOTE)) return;
    await Store.remove(id);
    // 12.8. 같은 브라우저에 저장된 이 사건의 현장 기록(휴대폰 화면 입력)도 함께 지움
    try { Object.keys(localStorage).filter(k => k.startsWith('fp-m:' + id + ':') || k.startsWith('fp-step:' + id + ':')).forEach(k => localStorage.removeItem(k)); } catch (e) { /* 무시 */ }
    if (cur && cur.caseId === id) { const rest = await Store.list(); await openCase(rest[0] || null); } else refreshSwitch();
    toast('사건을 지웠습니다');
  }
  const FILES_NOTE = '\n\n이 사건의 현장 기록(휴대폰 화면 입력)도 함께 지웁니다. 시스템 밖에 남은 파일은 직접 지우세요: 다운로드의 한글 파일, 현장 사진.';

  // 시트(전화 문구)
  document.addEventListener('click', e => {
    const s = e.target.closest('[data-sheet]'); if (s) { e.preventDefault(); $('#sheet-' + s.dataset.sheet).showModal(); }
    const t = e.target.closest('[data-toast]'); if (t) { e.preventDefault(); toast(t.dataset.toast); }
  });

  // 섭취식품 분류(작업 B-3, 임시안): 자동으로 나누고 담당자가 고칠 수 있음(foodCatFix)
  function renderFoodCat() {
    const r = cur.report, el = $('#fcat'); if (!el) return; const cats = M.foodCats(r); el.hidden = !(r.foods || []).length; if (el.hidden) return;
    el.innerHTML = '<span class="fcat-h">섭취식품 분류</span>' + r.foods.map((f, i) => `<label class="fcat-i">${esc(f)} <select data-fcat="${esc(f)}">${M.FOOD_CAT.map(c => `<option value="${c.code}"${c.code === cats[i] ? ' selected' : ''}>${c.n}</option>`).join('')}</select></label>`).join('');
  }
  document.addEventListener('change', e => { const s = e.target.closest('[data-fcat]'); if (!s || !cur) return;
    const f = s.dataset.fcat, r = cur.report; r.foodCatFix = r.foodCatFix || {};
    if (s.value === M.foodCatAuto(f)) delete r.foodCatFix[f]; else r.foodCatFix[f] = s.value; saveSoon(); });
  // 소속 시군(작업 B-2): 이 PC에 기억(meta sigungu), 새 사건에 넣음. 지금 사건에 시군이 없으면 함께 넣음
  let SG = '';
  $('#sg-sel').innerHTML += M.SIGUNGU.map(x => `<option>${x}</option>`).join('');
  $('#sg-sel').addEventListener('change', async e => { SG = e.target.value; await Store.setMeta('sigungu', SG);
    if (cur && !cur.sigungu) { cur.sigungu = SG; (cur.places || []).forEach(p => { if (!p.sigungu) p.sigungu = SG; }); await assignNo(cur); saveSoon(); renderAside(); refreshSwitch(); }
    toast(SG ? `소속 시군: ${SG}` : '소속 시군을 지웠습니다'); });

  // ---------- 시작 ----------
  (async () => {
    if (!Store.persistent) toast('이 브라우저는 저장을 지원하지 않아 창을 닫으면 내용이 사라집니다');
    SG = (await Store.getMeta('sigungu')) || ''; $('#sg-sel').value = SG;
    await ensureNos();
    const last = await Store.getMeta('lastCase');
    const c = last ? await Store.get(last) : null;
    const list = await Store.list();
    await openCase(c || list[0] || null);
    if (window.showStart) showStart();
  })();
})();
