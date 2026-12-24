/* parse-report.js — 식약처 보고관리시스템 발생보고(①~⑭) 복사본을 읽어 사건 정보로 바꾼다 (PRD F01)
   - 항목 번호(①~⑭) 또는 항목 이름(지침 p.48~49)으로 칸을 찾는다.
   - ④-1(업소·인허가), ⑨(공급업소), ⑩(김치·달걀: 현장에서 확인), ⑬(신고자), ⑭(보고자)는 읽지 않고 버린다.
   - 실제 화면을 복사한 모양은 아직 확인 전(내-4). 형식이 확정되면 LABELS만 고치면 된다. */
(function (global) {
  const CIRCLED = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭';
  // key: 내부 이름, re: 칸 시작을 알아보는 표현, keep: 저장 여부
  const LABELS = [
    { key: 'firstSymptomAt', no: '①', re: /최초\s*증상\s*발생\s*일시|최초\s*증상/ },
    { key: 'reportedAt', no: '②', re: /최초\s*신고\s*받은\s*일시|신고\s*일시|최초\s*신고/ },
    { key: 'investigatedAt', no: '③', re: /최초\s*원인\s*역학\s*조사\s*일시|원인\s*·?\s*역학\s*조사\s*일시|현장\s*조사\s*일시/ },
    { key: 'facilityLicense', no: '④-1', re: /인허가|업소명|시설\s*명/, drop: true },
    { key: 'facility', no: '④', re: /시설\s*정보|시설\s*상세|시설\s*구분|업종|업태/ },
    { key: 'counts', no: '⑤', re: /유증상자|총\s*섭취자/ },
    { key: 'water', no: '⑥', re: /용수/ },
    { key: 'symptoms', no: '⑦', re: /주요\s*증상/ },
    { key: 'foods', no: '⑧', re: /섭취\s*식품/ },
    { key: 'supplier', no: '⑨', re: /공급\s*업소|식재료\s*전문/, drop: true },
    { key: 'eggKimchi', no: '⑩', re: /김치|달걀|계란|난각/, drop: true },   // 현장에서 확인하므로 읽지 않음
    { key: 'narrative', no: '⑪', re: /발생\s*상황|경위/ },
    { key: 'actions', no: '⑫', re: /조치\s*사항/, drop: true },
    { key: 'reporterType', no: '⑬', re: /신고자/, drop: true },
    { key: 'reporter', no: '⑭', re: /보고자/, drop: true },
  ];

  function normDate(s) {
    if (!s) return '';
    const m = s.match(/(\d{2,4})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})\s*[.일]?\s*(?:\([^)]*\))?\s*(?:(\d{1,2})\s*[:시]\s*(\d{1,2})?)?/);
    if (!m) return '';
    let y = +m[1]; if (y < 100) y += 2000;
    const p = n => String(n).padStart(2, '0');
    let out = `${y}-${p(m[2])}-${p(m[3])}`;
    if (m[4] !== undefined) out += ` ${p(m[4])}:${p(m[5] || 0)}`;
    return out;
  }

  function bizFromText(t) {
    const rules = [
      ['KID', /유치원|어린이집/], ['SCH', /학교/], ['IND', /산업체|회사|사업장|기업/], ['WEL', /사회복지|요양/],
      ['HOS', /병원/], ['LUN', /도시락|운반\s*급식/], ['RES', /일반\s*음식점|음식점|식당|휴게\s*음식점/],
      ['EVT', /행사|야유회|뷔페\s*출장/], ['HOME', /가정/], ['UNK', /불명/], ['ETC_G', /집단\s*급식소/],
    ];
    for (const [code, re] of rules) if (re.test(t)) return code;
    return '';
  }

  // 텍스트를 칸별 조각으로 나눈다
  function segment(text) {
    const lines = text.replace(/\r/g, '').split('\n');
    const segs = []; let cur = null;
    for (const raw of lines) {
      const line = raw.trim(); if (!line) continue;
      let hit = null;
      const head = line.slice(0, 40);
      // 1) 동그라미 번호로 시작
      const cm = head.match(/^([①-⑭])(\s*-\s*1)?/);
      if (cm) {
        const no = cm[1] + (cm[2] ? '-1' : '');
        hit = LABELS.find(l => l.no === no) || LABELS.find(l => l.no === cm[1]);
        if (hit && hit.no === '④' && /인허가|업소명/.test(head)) hit = LABELS.find(l => l.key === 'facilityLicense');
      } else if (!(cur && cur.key === 'narrative')) {
        // 2) 항목 이름으로 시작(경위 칸 안에서는 번호로만 새 칸을 인정)(“이름 :” 또는 “이름<탭>”)
        const lm = head.match(/^([^:：\t]{2,24})\s*[:：\t]/);
        if (lm) hit = LABELS.find(l => l.re.test(lm[1]));
      }
      if (hit) {
        let val = line.replace(/^[①-⑭](\s*-\s*1)?\s*/, '');
        val = val.replace(/^\(?[^:：\t)]{0,24}\)?\s*[:：\t]\s*/, (m) => (hit.re.test(m) || /^\(/.test(m) ? '' : m));
        cur = { key: hit.key, drop: !!hit.drop, no: hit.no, lines: val ? [val] : [] };
        segs.push(cur);
      } else if (cur) cur.lines.push(line);
    }
    return segs;
  }

  function parse(text) {
    const segs = segment(text || '');
    const data = {}, found = new Set(), dropped = [];
    for (const s of segs) {
      const v = s.lines.join('\n').trim();
      if (s.drop) { dropped.push(s.no); continue; }
      switch (s.key) {
        case 'firstSymptomAt': case 'reportedAt': case 'investigatedAt': {
          const d = normDate(v); if (d) { data[s.key] = d; found.add(s.key); } break;
        }
        case 'facility': {
          const b = bizFromText(v); if (b) { data.bizType = b; found.add('bizType'); }
          const mt = (v.match(/직영|위탁|운반/) || [])[0]; if (mt) { data.mealType = mt; found.add('mealType'); }
          break;
        }
        case 'counts': {
          const num = re => { const m = v.match(re); return m ? Number(m[1].replace(/,/g, '')) : null; };
          let c = num(/섭취자\s*수?\s*[:：]?\s*([\d,]+)/), p = num(/환자\s*수?\s*[:：]?\s*([\d,]+)/), d = num(/사망자?\s*수?\s*[:：]?\s*([\d,]+)/);
          if (c === null && p === null) { const m = v.match(/([\d,]+)\s*[/·]\s*([\d,]+)(?:\s*[/·]\s*([\d,]+))?/); if (m) { c = +m[1].replace(/,/g, ''); p = +m[2].replace(/,/g, ''); d = m[3] ? +m[3] : null; } }
          if (c !== null) { data.consumers = c; found.add('consumers'); }
          if (p !== null) { data.patients = p; found.add('patients'); }
          if (d !== null) { data.deaths = d; found.add('deaths'); }
          break;
        }
        case 'water': {
          const a = /상수도/.test(v), b = /지하수/.test(v);
          const w = a && b ? '상수도+지하수' : a ? '상수도' : b ? '지하수' : (v ? '기타' : '');
          if (w) { data.water = w; found.add('water'); } break;
        }
        case 'symptoms': {
          const marked = /[☑■✔✓▣]|\[v\]|\[x\]/i.test(v);
          let list;
          if (marked) list = [...v.matchAll(/(?:[☑■✔✓▣]|\[[vx]\])\s*([가-힣]+)/gi)].map(m => m[1]);
          else list = CaseModel.SYMPTOMS.filter(sy => v.includes(sy));
          if (list.length) { data.symptoms = [...new Set(list)]; found.add('symptoms'); } break;
        }
        case 'foods': {
          const list = v.split(/[,，、\n]/).map(x => x.replace(/^[\s\-•·]+/, '').trim()).filter(Boolean);
          if (list.length) { data.foods = list; found.add('foods'); } break;
        }
        case 'narrative': if (v) { data.narrative = v; found.add('narrative'); } break;
      }
    }
    // 공통 섭취 일시(12.4.): 경위 ⑪에서 '섭취·식사·중식·조식·석식' 줄의 첫 일시. 연도는 최초 증상 일시에서 가져옴(잠복기 계산용)
    if (data.narrative) {
      const line = data.narrative.split('\n').find(l => /섭취|식사|중식|조식|석식|급식/.test(l) && /\d{1,2}\s*\.\s*\d{1,2}\s*\./.test(l));
      const m = line && line.match(/(\d{1,2})\s*\.\s*(\d{1,2})\s*\.(?:\s*\([^)]*\))?\s*(\d{1,2}):(\d{2})/);
      const y = (data.firstSymptomAt || '').slice(0, 4) || String(new Date().getFullYear());
      if (m) { const p = n => String(n).padStart(2, '0'); data.mealAt = `${y}-${p(m[1])}-${p(m[2])} ${p(m[3])}:${m[4]}`; found.add('mealAt'); }
    }
    const WANT = ['bizType', 'consumers', 'patients', 'water', 'foods', 'firstSymptomAt', 'reportedAt', 'investigatedAt', 'symptoms', 'narrative'];
    return { data, found: [...found], missing: WANT.filter(k => !found.has(k)), dropped: [...new Set(dropped)] };
  }

  // 시험용 가상 발생보고 3종(실제 사건 아님 · 업소명 등은 ○○ 처리)
  const SAMPLES = {
    RES: { label: '일반음식점 (가족 모임)', text: `① 최초 증상 발생일시 : 2026-07-02 21:00
② 최초 신고받은 일시 : 2026-07-03 09:40
③ 최초 원인역학조사 일시 : 2026-07-03 14:00
④-1 시설정보 : 인허가 ○ / 업소명 ○○식당 / 인허가번호 0000-000
④-2 시설상세 : 식품접객업 / 일반음식점 / 한식
⑤ 유증상자 : 총 섭취자수 14 / 환자수 6 / 사망자수 0
⑥ 용수 : 상수도
⑦ 주요증상 : ☑설사 ☑복통 ☑구토 ☑발열 □두통
⑧ 섭취식품명 : 육회, 계란말이, 비빔밥, 된장찌개, 겉절이
⑨ 식재료 전문공급업소 정보 : ○○미트 / ○○시 ○○로 34
⑩ 김치·달걀 정보 : 달걀 난각번호 확인 필요 / 겉절이 업소 자체 조리
⑪ 발생상황 및 경위 : 7.2.(목) 18:30 가족 모임 14명이 ○○식당에서 저녁 식사
7.2.(목) 21:00경부터 6명이 설사·복통·발열 증상
7.3.(금) 09:40 증상자 가족이 보건소에 신고
⑬ 신고자유형 : 환자(보호자)
⑭ 보고자 : ○○시 위생과 ○○○ 031-000-0000` },
    IND: { label: '산업체 집단급식소 (직영·지하수)', text: `① 최초 증상 발생일시 : 2026-06-13 09:00
② 최초 신고받은 일시 : 2026-06-13 16:20
③ 최초 원인역학조사 일시 : 2026-06-13 18:00
④-1 시설정보 : 인허가 ○ / 업소명 ○○○○(주) 구내식당 / 인허가번호 0000-000
④-2 시설상세 : 집단급식소 / 산업체 / 직영
⑤ 유증상자 : 총 섭취자수 410 / 환자수 23 / 사망자수 0
⑥ 용수 : 지하수
⑦ 주요증상 : ☑설사 ☑복통 □구토 □발열
⑧ 섭취식품명 : 쌀밥, 된장국, 계란말이, 제육볶음, 배추김치
⑨ 식재료 전문공급업소 정보 : ○○상회 / ○○시 ○○로 12
⑩ 김치·달걀 정보 : 난각번호 확인 중 / 배추김치(○○식품)
⑪ 발생상황 및 경위 : 6.12.(금) 12:00 직원 410명 중식 섭취
6.13.(토) 09:00경부터 설사·복통 유증상자 발생
6.13.(토) 16:20 사업장 보건관리자 신고
⑬ 신고자유형 : 시설 관계자
⑭ 보고자 : ○○시 식품위생과 ○○○ 031-000-0000` },
    SCH: { label: '학교 집단급식소 (중학교·위탁)', text: `① 최초 증상 발생일시 : 2026-09-08 07:30
② 최초 신고받은 일시 : 2026-09-08 10:15
③ 최초 원인역학조사 일시 : 2026-09-08 13:00
④-1 시설정보 : 인허가 ○ / 업소명 ○○중학교 급식소 / 인허가번호 0000-000
④-2 시설상세 : 집단급식소 / 학교 / 위탁
⑤ 유증상자 : 총 섭취자수 620 / 환자수 48 / 사망자수 0
⑥ 용수 : 상수도
⑦ 주요증상 : ☑구토 ☑설사 ☑메스꺼움 □발열
⑧ 섭취식품명 : 잡곡밥, 미역국, 닭갈비, 오이무침, 배추김치, 요구르트
⑨ 식재료 전문공급업소 정보 : ○○푸드 / ○○시 ○○로 56
⑩ 김치·달걀 정보 : 배추김치(○○식품, 가공품)
⑪ 발생상황 및 경위 : 9.7.(월) 12:20 학생·교직원 620명 중식 섭취
9.8.(화) 07:30경부터 1·2학년 학생 구토·설사, 보건실 방문 증가
9.8.(화) 10:15 학교 보건교사가 신고
⑬ 신고자유형 : 시설 관계자
⑭ 보고자 : ○○시 식품안전과 ○○○ 031-000-0000` },
  };
  const SAMPLE = SAMPLES.IND.text;

  global.ReportParser = { parse, normDate, bizFromText, SAMPLE, SAMPLES };
})(window);
