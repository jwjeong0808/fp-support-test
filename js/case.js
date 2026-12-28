/* case.js — 사건 데이터 만들기와 규칙 (PRD 6-1, F03)
   원칙: 업소명·인허가번호·공급업소·신고자·보고자는 담지 않는다. */
(function (global) {
  // 시설 종류: 식약처 발생보고 ④-1과 같은 5가지(통계 '원인시설' 분류와도 같음)
  // 코드·분류는 지식 데이터(kb/codes.json → js/kb.js)에서 읽음(12.7. 작업 A). 시설 종류는 식약처 발생보고 ④-1과 같은 5가지,
  //  시설상세(BIZ_TYPES)는 임시 목록(보고시스템 드롭다운 보기는 시군 설문에서 확인 후 교체), code는 출동 준비·조사반 판정 규칙에 쓰는 내부 값
  const KB = global.KB;
  const APP = '2026.12.18';   // 시스템 판(바꿀 때마다 고침). 지식 판은 KB.version
  // 관찰 결과 보기 글자 → 보기 ID(SURVEY.1-1.O01). 목록에 없는 글자(직접 입력)는 'FREE'. 예전 기록도 글자로 찾아 채움
  const obsIds = (no, labels) => { const d = KB.survey.DETAIL[no]; return (labels || []).map(t => { const i = d ? d.opts.findIndex(o => o[0] === t) : -1; return i >= 0 ? d.optIds[i] : 'FREE'; }); };
  const verText = () => `시스템 ${APP} · 지식 데이터 ${KB.version}`;
  const FACILITIES = KB.codes.FACILITIES, BIZ_TYPES = KB.codes.BIZ_TYPES;
  const isMeal = b => !!b && (b.group.startsWith('집단급식소') || b.code === 'LUN' || b.code === 'KID2');   // 급식방법·인원을 묻는 시설
  const WATER = KB.codes.WATER, SYMPTOMS = KB.codes.SYMPTOMS, PLACE_KINDS = KB.codes.PLACE_KINDS;

  function newId() {
    const d = new Date(), p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${Math.random().toString(36).slice(2, 6)}`;
  }

  // 사건 기록 형식 case-2(12.7. 작업 B). 예전 판(schema 1)은 upgrade()로 올려 저장
  //  places[]: 장소별 시군·기록 파일을 만든 기기·만든 시각·현장 기록 확인 시각. 종이 원본 대조 칸(paperChecked, 행 paper)은 없앰(작업 G)
  //  shown: 화면에 보여 준 원인물질 후보·추가 검사(판단이 아니라 기록), app·kb: 만든 시스템·지식 데이터 판
  const place = (id, kind, sg) => ({ placeId: id, kind, sigungu: sg || '', device: '', exportedAt: '', confirmedAt: '' });
  function newCase(sg) {
    return {
      caseId: newId(), schema: 'case-2', app: APP, kb: KB.version, sigungu: sg || '', status: '출동전', createdAt: new Date().toISOString(),
      report: { firstSymptomAt: '', reportedAt: '', investigatedAt: '', industry: '', bizType: '', upjong: '',
        consumers: null, patients: null, deaths: null, water: '', symptoms: [], foods: [], foodCatFix: {}, mealAt: '', narrative: '' },
      reportSource: {},            // 필드별 'auto'(붙여넣기에서 읽음) | 'manual'
      pre: { mealType: '', servings: null, cooks: null },
      prep: { checks: {} },
      places: [place('P1', '발생 시설', sg)],
      survey: {}, samples: [], shown: {},
    };
  }
  function upgrade(c) {
    if (!c || c.schema === 'case-2') return false;
    c.schema = 'case-2'; c.app = c.app || APP; c.kb = c.kb || KB.version; c.sigungu = c.sigungu || '';
    c.places = (c.places || [{ placeId: 'P1', kind: '발생 시설' }]).map(p => Object.assign(place(p.placeId, p.kind, c.sigungu), p));
    c.report = c.report || {}; c.report.foodCatFix = c.report.foodCatFix || {}; c.shown = c.shown || {};
    delete c.paperChecked;
    Object.values(c.surveys || {}).forEach(v => (v.rows || []).forEach(r => { delete r.paper; }));
    return true;
  }
  // 섭취식품 분류(임시안 kb/codes.json FOOD_CAT): 낱말을 앞 분류부터 맞춰 봄. 담당자가 고친 값(foodCatFix)이 우선
  const FC = KB.codes.FOOD_CAT;
  const foodCatAuto = f => { const x = FC.find(c => c.w && new RegExp(c.w).test(f)); return x ? x.code : 'ETC'; };
  const foodCats = r => (r.foods || []).map(f => (r.foodCatFix || {})[f] || foodCatAuto(f));
  const foodCatName = code => (FC.find(c => c.code === code) || {}).n || code;
  // 검체 종류 코드(kb/codes.json SAMPLE_KIND): 채취 위치 글자와 조사표 항목으로 나눔
  const sampleKind = (no, item) => /보존식/.test(item) ? 'PRESERVE' : no === '5' ? 'HUMAN' : no === '1-3' && !/손잡이/.test(item) ? (/정수기|음용|먹는물|생수|식수/.test(item) ? 'DW' : 'CW')
    : /칼|도마|행주|손잡이|수도꼭지|바닥|배수구|용기|식기|싱크대|세정대|고무장갑|앞치마|도말|변기|화장실/.test(item) ? 'ENV' : /원재료|원료|식재료|납품/.test(item) ? 'INGR' : 'FOOD';

  // 원인·역학조사반 구성 — 식중독 표준업무 지침 p.50 나.만 따름(11.26. 결정: 조사반 편성은 지침만 연결)
  //  학교 2인 이상 · 50인 이상 · 유치원·어린이집 15인 이상 → 식약처(지방식약청), 시·도 및 시·군·구 / 50인 미만 → 시·군·구
  function teamRule(c) {
    const r = c.report, n = Number(r.patients) || 0, b = r.bizType;
    if (!b && !n) return null;
    const g = (b === 'SCH' && n >= 2) || n >= 50 || (/^KID/.test(b) && n >= 15);
    const biz = BIZ_TYPES.find(x => x.code === b);
    return {
      guide: { joint: g, text: g ? KB.prep.TEAM.jointText : KB.prep.TEAM.localText },
      basis: [biz ? biz.label : '시설 미정', n ? `환자 ${n}명` : '환자 수 미입력'].join(', '),
      school: b === 'SCH',
      // 사건 정보로 판단할 수 없어 담당자가 확인할 경우(지침 p.50 문구)
      more: g ? KB.prep.TEAM.moreJoint : KB.prep.TEAM.moreLocal,
    };
  }

  // 이 사건에서 휴대폰에 나올 업태 카드(P1에서 내용 채움) — 지금은 조건만 계산
  function cards(c) {
    const r = c.report, out = [];
    const biz = BIZ_TYPES.find(x => x.code === r.bizType);
    if (biz && biz.group.startsWith('집단급식소')) out.push('집단급식소 식단표·보존식 확인');
    if (r.bizType === 'SCH') out.push('학교 추가 조사(결석·보건실·가족 증상)');
    if (/^KID/.test(r.bizType || '')) out.push('어린이집·유치원 추가 조사(반별 발생·화장실)');
    if (/지하수/.test(r.water)) out.push('지하수 용수 우선 확인 · 노로바이러스 검사');
    if (r.foods.some(f => /계란|달걀|란/.test(f))) out.push('달걀: 난각번호 확인');
    if (r.foods.some(f => /김치/.test(f))) out.push('김치: 제품 정보 확인');
    return out;
  }

  // 출동 준비 목록 — 표준업무 지침 근거. 사건 조건에 따라 항목이 늘거나 줄어든다.
  //  지침 쪽수는 인쇄 쪽 기준. 확인만 하고 내용은 입력하지 않는 항목은 desc에 적는다.
  function prepList(c) {
    const r = c.report, b = r.bizType, t = teamRule(c);
    const gw = /지하수/.test(r.water || ''), egg = (r.foods || []).some(f => /계란|달걀|지단/.test(f));
    // 12.18. 사용자 결정: '이 사건에서 챙길 것'을 없애고 일의 종류별 세 묶음으로. 사건 조건에 따라 생기는 항목(why 꼬리표)은 해당 묶음 안에
    //  ① 연락·조사 계획: 현장조사 계획 수립(감염부서와 일정·인체검체 분담 포함, p.36) · 현장 보존 지시 + 합동조사 연락·교육청 알림
    //  ② 조사 장소·사전 확인: 장소 목록 + 행정시스템 사전 확인 + 공급업소·도시락 현황
    //  ③ 준비물: 상시 비치품 + 지하수·달걀·어린이집 추가 준비물
    //  뺀 것: 식약처 원인추정시스템 확인(사전 브리핑 아래 안내와 겹침), '추가 장소도 같은 사전 확인'(장소가 같은 묶음에 보임)
    const H = (id, why) => why ? { ...KB.prep.HOT[id], why } : { ...KB.prep.HOT[id] };   // 문구·근거는 kb/prep.json, 조건은 여기
    const P = KB.prep.ITEMS_plan, plan = [{ ...P.find(x => x.id === 'plan'), src: 'p.51 가.·p.36', desc: '감염부서와 출동 일정·인체검체 채취 분담 포함' }, { ...P.find(x => x.id === 'preserve') }];
    if (t && t.guide.joint) plan.push(H('joint'));
    if (b === 'SCH') plan.push(H('edu'));
    const admin = KB.prep.ITEMS_admin.map(x => ({ ...x }));
    if (c.places.some(p => p.kind === '식재료 공급업소')) admin.push(H('supply'));
    if (b === 'LUN') admin.push(H('lunch'));
    const kit = KB.prep.ITEMS_kit.map(x => ({ ...x }));
    // 12.18. 노란 꼬리표 대신 항목 이름 앞에 조건을 적음(예: 달걀: 30알 이상…)
    const X = (id, w) => { const x = H(id); delete x.why; x.label = w + ': ' + x.label; return x; };
    if (gw) kit.push(X('x-gw', '지하수'));
    if (egg) kit.push(X('x-egg', '달걀'));
    if (/^KID/.test(b || '')) kit.push(X('x-kid', '어린이집'));
    return [
      { id: 'plan', title: '연락·조사 계획', team: true, items: plan },
      { id: 'admin', title: '조사 장소·사전 확인', places: true, items: admin },
      { id: 'kit', title: '준비물', items: kit },
    ];
  }

  // QR·주소에 담는 것: 사건 조건만(PRD 6-3). 업소명·경위는 넣지 않는다.
  // 잠복기(시간) = 최초 증상 일시 − 공통 섭취 일시. 둘 중 하나라도 없거나 순서가 맞지 않으면 null
  const toDate = t => { const m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:\s+(\d{1,2}):(\d{2}))?/); return m ? new Date(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) : null; };
  function incubation(r) {
    const a = toDate(r.mealAt), b = toDate(r.firstSymptomAt); if (!a || !b) return null;
    const h = (b - a) / 3600000; return h > 0 && h < 24 * 60 ? Math.round(h * 10) / 10 : null;
  }
  // 휴대폰에 넘기는 사건 조건. 12.4.부터 원인물질 후보용으로 증상(s)·잠복기 시간(h)·발생 월(t)을 더함(일시·경위는 넘기지 않음)
  // pl을 주면 그 장소 전용 주소(작업 H: 장소별 QR). sg: 시군(사건 또는 그 장소)
  function qrHash(c, pl) {
    const r = c.report, h = incubation(r), d = toDate(r.firstSymptomAt) || toDate(r.mealAt), P = pl ? (c.places || [])[pl - 1] : null;
    const q = new URLSearchParams({ c: c.caseId, b: r.bizType || '', w: r.water || '', f: (r.foods || []).join(','), m: (c.pre && c.pre.mealType) || '', u: r.upjong || '',
      p: c.places.map(p => p.kind).join(','), s: (r.symptoms || []).join(','), h: h == null ? '' : String(h), t: d ? String(d.getMonth() + 1) : '',
      ma: r.mealAt || '', fs: r.firstSymptomAt || '', sg: (P && P.sigungu) || c.sigungu || '', dm: (c.pre && c.pre.dorm) || '' });   // 12.24. dm: 기숙사 학교(사전 정보)   // 공통 섭취·최초 증상 일시: 휴대폰에서 고칠 수 있게(개인정보 아님)
    if (P) q.set('pl', String(pl));
    return '#' + q.toString();
  }

  function label(c) {
    const biz = BIZ_TYPES.find(x => x.code === c.report.bizType);
    const d = c.report.firstSymptomAt ? c.report.firstSymptomAt.slice(0, 10) : c.createdAt.slice(0, 10);
    return `${c.practice ? '연습 · ' : ''}${d} · ${biz ? biz.label : '시설 미정'}${c.report.patients ? ' · 환자 ' + c.report.patients + '명' : ''}`;
  }

  global.CaseModel = { APP, verText, obsIds, upgrade, foodCats, foodCatAuto, foodCatName, sampleKind, SIGUNGU: KB.codes.SIGUNGU, FOOD_CAT: FC, FACILITIES, isMeal, BIZ_TYPES, WATER, SYMPTOMS, PLACE_KINDS, newCase, teamRule, cards, qrHash, label, prepList, incubation };
})(window);
