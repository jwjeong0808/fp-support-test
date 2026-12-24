// 관계 법령(현장 화면 '관계 법령' 창)
//  - 11.26.: 식중독 표준업무 지침(2026)이 인용·수록한 법령만 연결(BASIS·FIELD·COMMON·MEAL·UPJONG, 지침 칩 표시)
//  - 12.4.(자문 반영): 2026. 12. 2. 법령 자문회의 결과(결과보고 v2, 자문 의견서)에 따라 지침 밖 조문도 표시 범위를 넓힘
//    (PROC 조사 절차, REFUSE 거부·방해, PENALTY 위반 조문–과태료, ACTS 현장 조치 성격, CONFIRMED 원인 확정 시 처분).
//    지침 칩 대신 src 없이 표시하고, 화면 앞·뒤에 NOTICE(법적 효력 없음) 문구를 둔다.
//    금액·처분은 시행령 [별표 2](대통령령 제36593호, 2026.8.18.), 시행규칙 [별표 23](2026.9.1.)·[별표 27](2023.5.19.) 사본과 대조함
//  - 조사표 항목마다 붙이지 않는다: 조사표 O는 원인 가능성 표시이지 법 위반 판정이 아니다
//  - 조문 제목 대조: 식품위생법(법률 제21525호, 2026.10.8.), 같은 법 시행규칙(총리령 제2150호, 2026.9.1.), 축산물 위생관리법(법률 제21525호, 2026.10.8.)
(function (global) {
  const LAW = 'https://www.law.go.kr/법령/';
  // 별표 바로가기: 법령명으로 현행 별표를 엶(lsiSeq 없이, 국가법령정보센터가 현행본으로 연결. 11.26. 확인)
  const BYL = (nm, no) => `https://www.law.go.kr/LSW/lsBylInfoPLinkR.do?lsNm=${encodeURIComponent(nm)}&bylNo=${String(no).padStart(4, '0')}&bylBrNo=00&bylCls=BE&bylEfYdYn=Y`;
  const L = (t, ref, src, why, path) => ({ t, ref, src, why, url: path ? (/^https?:/.test(path) ? path : LAW + path) : '' });

  // 1. 조사 근거(지침 제1장 2. 법적 근거)
  const BASIS = global.KB.laws.BASIS;
  // 2. 현장 조사 때(지침 본문이 직접 인용)
  const FIELD = global.KB.laws.FIELD;
  // 3. 현장 확인 기준(지침 p.53 다.4): 시행규칙 제2조·제36조 위생기준 준수 여부 점검
  const COMMON = global.KB.laws.COMMON;
  // 집단급식소: 지침 부록 관계 법령에 수록된 조문(p.160~165). 시설기준은 지침에 인용되지 않아 연결하지 않음
  const MEAL = global.KB.laws.MEAL;
  // 영업소: 업종(시행규칙 [별표 14] 업종별 시설기준, 2026.9.1. 개정본의 호 구성)
  const UPJONG = global.KB.laws.UPJONG;
  const B14 = u => L(`업종별 시설기준(${u.n})`, `식품위생법 시행규칙 제36조 [별표 14] ${u.ho}`, '지침 p.53 다.4)', '선택한 업종에 해당하는 부분', BYL('식품위생법 시행규칙', 14));
  const upjong = k => UPJONG.find(u => u.k === k);
  // 시설에 맞는 '현장 확인 기준' 묶음: meal 집단급식소 여부, up 업종 코드(위탁 운영이면 '9')
  // 12.23. 시설 유형별 준수사항·시설기준([별표 24]·[별표 25]·급식안전관리 고시·학교 [별표 4]·위탁 [별표 17] 제8호), 유치원·어린이집 함께 적용할 법령 추가
  //        (kb laws MEAL_MORE·SCH_MORE·WITAK_MORE·KID_LAW, 출처 메모는 kb note·reviewed에만 둠). biz: 시설상세 코드
  const K = global.KB.laws;
  function standards(meal, up, biz) {
    const g = [{ h: '모든 시설 공통', list: COMMON }];
    if (meal) g.push({ h: '집단급식소', list: MEAL.concat(K.MEAL_MORE || [], biz === 'SCH' ? K.SCH_MORE || [] : []) });
    const u = upjong(up);
    if (u) g.push({ h: meal && u.k === '9' ? '위탁 운영인 경우(위탁급식영업)' : '업종: ' + u.n, list: [B14(u)].concat(meal && u.k === '9' ? K.WITAK_MORE || [] : []), cond: meal && u.k === '9' });
    // 유치원·어린이집: 1회 50명 이상(KID, 집단급식소)은 어린이집·유치원, 50명 미만(KID2)은 어린이집·원아 50명 미만 사립유치원
    if ((meal && biz === 'KID') || biz === 'KID2') g.push({ h: '함께 적용할 법령(다른 기관 소관 · 위반이 의심되면 관리 기관에 통보)', list: (K.KID_LAW || []).filter((x, i) => i === 0 || (biz === 'KID' ? i === 1 : i === 2)) });
    return g;
  }
  // 화면 공통: 한 줄 항목(현행 조문 버튼은 data-law-url)
  const item = x => `<div class="law-it"${x.kbId ? ` data-fb="${x.kbId}"` : ''}><div><b>${x.t}</b><span class="ref">${x.ref}</span><div class="why">${x.why}</div></div><div class="law-r">${x.src ? `<span class="chip chip-guide law-src"><i>지침</i><span>${x.src.replace(/^지침 /, '')}</span></span>` : ''}${x.url ? `<button class="btn btn-s btn-law" type="button" data-law-url="${x.url}">${/lsBylInfo/.test(x.url) ? '현행 별표' : '현행 조문'}</button>` : ''}</div></div>`;
  // 현장 확인 기준 묶음을 화면에 붙임: 시설(집단급식소·영업소·영업소 아님) 버튼 + 위탁 운영 / 업종 선택. o: { biz(시설상세 코드), up(업종), witak }
  function mountStandards(facEl, listEl, o) {
    const grp = (global.CaseModel && o.biz && (CaseModel.BIZ_TYPES.find(x => x.code === o.biz) || {}).group) || '';
    let up = o.up || '', witak = !!o.witak;
    let kind = /^집단급식소/.test(grp) ? 'meal' : grp === '식품접객업' || up ? 'biz' : grp ? 'none' : 'meal';
    const KINDS = [['meal', '집단급식소'], ['biz', '영업소'], ['none', '영업소 아님']];
    function draw() {
      facEl.innerHTML = KINDS.map(([k, n]) => `<button type="button" aria-pressed="${k === kind}" data-kind="${k}">${n}</button>`).join('')
        + (kind === 'meal' ? `<button type="button" aria-pressed="${witak}" data-witak="1">위탁 운영</button>` : '')
        + (kind === 'biz' ? `<select class="law-up" aria-label="업종"><option value="">업종 선택</option>${UPJONG.map(u => `<option value="${u.k}"${u.k === up ? ' selected' : ''}>${u.n}</option>`).join('')}</select>` : '');
      const g = standards(kind === 'meal', kind === 'meal' ? (witak ? '9' : '') : kind === 'biz' ? up : '', o.biz);
      listEl.innerHTML = g.map(x => x.cond ? `<div class="law-cond"><span class="law-cond-h">${x.h}</span>${x.list.map(item).join('')}</div>` : `<p class="law-sub">${x.h}</p>` + x.list.map(item).join('')).join('')
        + (kind === 'biz' && !up ? '<p class="small" style="margin:8px 0;color:#7A3E00">업종을 고르면 [별표 14] 중 그 업종 부분이 나옵니다.</p>' : '')
        + (kind === 'meal' ? `<p class="law-sub">위반 시 과태료 <span class="small muted">집단급식소 · 1·2·3차</span></p>` + (witak ? '' : PENALTY.map(penaltyItem).join('')) + `<p class="small law-pen-note">${witak ? '위탁 운영이면 위탁급식영업자가 행정처분 대상이라 직영 집단급식소 과태료를 보여 주지 않습니다. ' : ''}${PEN_NOTE}</p>` : '');
    }
    facEl.addEventListener('click', e => {
      const k = e.target.closest('[data-kind]'); if (k) { kind = k.dataset.kind; draw(); return; }
      if (e.target.closest('[data-witak]')) { witak = !witak; draw(); }
    });
    facEl.addEventListener('change', e => { if (e.target.classList.contains('law-up')) { up = e.target.value; draw(); } });
    draw();
  }

  // ===== 12.4. 법령 자문 반영 =====
  // 안내 문구(자문 5: 식약처 질의응답집 방식, 시스템 앞·뒤에 넣음)
  const NOTICE = global.KB.laws.NOTICE;
  const notice = () => `<div class="law-notice law-disc" role="note"><span class="note-icon">!</span><div><b>안내</b> ${NOTICE}</div></div>`;
  // 조사 절차(자문 1, 문항 Ⅱ-1 '수정 필요'): 현장 도착 때 지켜야 할 절차
  const PROC = global.KB.laws.PROC;
  const PROC_WARN = global.KB.laws.PROC_WARN;
  // 거부·방해(자문 1·Ⅲ-9): 벌칙과 영업정지를 함께 보여 줌
  const REFUSE = global.KB.laws.REFUSE;
  // 위반 조문–과태료(자문 2, 우선 연결 대상: 집단급식소, 1·2·3차, 만원)
  //  위탁급식영업자에게 위탁한 집단급식소는 시행령 [별표 2] 퍼목·[별표 27] 제2호 대상에서 빠짐(위탁급식영업자 행정처분)
  const P = (t, viol, fine, by, url, key) => ({ t, viol, fine, by, url, key });
  const PENALTY = global.KB.laws.PENALTY;
  const won = n => n >= 1000 ? (n / 1000).toLocaleString('ko-KR') + ',000' : String(n);
  const fineTxt = f => `과태료 ${f.map(won).join('·')}만원`;
  const penaltyItem = x => `<div class="law-it law-pen"><div><b>${x.t}</b><span class="ref">${x.viol}</span><div class="why"><span class="pen-fine">${fineTxt(x.fine)}</span> <span class="pen-n">(1·2·3차)</span> · ${x.by}</div></div><div class="law-r">${x.url ? `<button class="btn btn-s btn-law" type="button" data-law-url="${x.url}">현행 별표</button>` : ''}</div></div>`;
  const PEN_NOTE = global.KB.laws.PEN_NOTE;
  // 현장 조치의 성격(자문 3·Ⅲ-10~16): cmd 명령(따르지 않으면 처분), adv 권고, warn 주의(처벌 규정 없음), none 표시 보류
  const ACTS = global.KB.laws.ACTS;
  const NAT = { cmd: ['명령', '따르지 않으면 처분'], adv: ['권고', '강제 근거 없음'], warn: ['주의', '처벌 규정 없음'], none: ['근거 확인 중', '식약처 확인 필요'] };
  const natTag = id => { const a = ACTS[id]; if (!a) return ''; const [n, s] = NAT[a.nat];
    return `<span class="nat nat-${a.nat}" title="${s}">${n}</span><button class="qhelp" type="button" aria-label="${n} 근거 보기" data-help="${n}(${s}) · ${a.b}">?</button>`; };
  // 원인 확정 시 처분 기준(자문 4·종합 의견): 법 제4조제3호, [별표 23] Ⅰ. 일반기준 14.
  const CONFIRMED = global.KB.laws.CONFIRMED;
  const CONF_NOTE = global.KB.laws.CONF_NOTE;
  // 현행 조문·별표 버튼: 새 창
  global.document && document.addEventListener('click', e => { const x = e.target.closest && e.target.closest('[data-law-url]'); if (x) window.open(x.dataset.lawUrl, '_blank', 'noopener'); });
  global.LAWS = { BASIS, FIELD, COMMON, MEAL, UPJONG, B14, BYL, upjong, standards, item, mountStandards,
    NOTICE, notice, PROC, PROC_WARN, REFUSE, PENALTY, PEN_NOTE, penaltyItem, fineTxt, ACTS, natTag, CONFIRMED, CONF_NOTE };
})(window);
