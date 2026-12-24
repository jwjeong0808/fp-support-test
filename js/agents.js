/* agents.js — 사건 정보로 본 식중독 원인물질 후보와 검체 채취 안내(휴대폰 m.html)
   근거(쪽수는 인쇄 쪽):
   - 「식중독 표준업무 지침」(식약처, 2026): 제3장 Ⅱ.5 검체 채취 요령 p.58~59, 〈참고 1〉 p.61, 〈참고 3〉 p.62,
     〈참고 4〉 원인식품 검체선정 참고자료 p.63, 〈참고 5〉 원인균별 오염경로·증세/잠복기 p.64, 제5장 원인체별 특징 p.98~126
   - 「2026년 식품안전관리지침」 Ⅷ.3. 보존식 등 검체 채취 및 검사 요령 p.601~602, 〈참고 2〉 p.605
   원칙
   - 후보는 확정 판단이 아니라 검체를 빠뜨리지 않게 돕는 조사 지원정보다. 검사항목은 원칙적으로 30종(지침 p.59 바.)이며 후보로 줄이지 않는다.
   - 점수는 지침에 적힌 잠복기·주요증상·발생시기·원인식품·용수만 쓴다(가중치는 지원단이 정한 것으로, 표준화 자문 대상).
   - 잠복기(h, 시간) = 최초 증상 일시 − 공통 섭취(의심 식사) 일시. 사건에 없으면 잠복기로 거르지 않는다. */
(function (global) {
  // inc: 잠복기 범위(시간) 목록, typ: 대부분 범위, sym: 지침 주요증상, mon: 발생시기(월), food: 원인식품·검출 식품 낱말,
  // water: 지하수 가점, kid: 어린이집 사람 간 전파 가점, sample: 이 원인체를 생각할 때 더 챙길 검체, env: 검출된 환경검체(〈참고 4〉)
  const KB = global.KB;
  const A = KB.agents.A;             // 원인체 10종(kb/agents.json AGENT.*), 12.7. 작업 A로 코드에서 분리
  // 사건 조건 → 후보. o: { h(잠복기 시간|null), sym[], mon(1~12|null), foods[], water, kid(bool) }
  // 짧은 낱말이 다른 음식에 잘못 걸리지 않게: 굴 ↔ 굴비, 회 ↔ 회식
  const EXCL = Object.fromEntries(Object.entries(KB.agents.EXCL).map(([k, v]) => [k, new RegExp(v)]));
  const W = KB.agents.WEIGHTS;       // 점수 가중치(지원단 설정)
  const hit = (f, w) => f.includes(w) && !(EXCL[w] && EXCL[w].test(f));
  function rank(o) {
    const out = [], off = [];
    const foods = (o.foods || []).filter(Boolean);
    A.forEach(a => {
      let s = 0; const why = [];
      if (o.h != null) {
        const inR = a.inc.some(([x, y]) => o.h >= x && o.h <= y);
        if (!inR) { off.push(a); return; }
        s += W.inc; why.push(`잠복기 ${fmtH(o.h)}: ${a.incT} 안`);
        if (a.typ && o.h >= a.typ[0] && o.h <= a.typ[1]) s += W.typ;
      }
      const sm = (o.sym || []).filter(x => a.sym.includes(x));
      if (sm.length) { s += Math.min(sm.length * W.symEach, W.symMax); why.push('증상 ' + sm.join('·')); }
      if (o.mon && a.mon && a.mon.includes(o.mon)) { s += W.mon; why.push(`발생시기 ${o.mon}월`); }
      const fm = foods.filter(f => a.food.some(w => hit(f, w)));
      if (fm.length) { s += W.food; why.push('섭취식품 ' + fm.join(', ')); }
      if (a.water && /지하수/.test(o.water || '')) { s += a.water; why.push('지하수 사용'); }
      if (a.kid && o.kid) { s += a.kid; why.push('어린이집·유치원(사람 간 전파)'); }
      out.push({ a, s, why, fm, sm });
    });
    out.sort((x, y) => y.s - x.s);
    return { list: out, off };
  }
  // 기본 검사항목(세균 10종 등) 밖에서 따로 요청할 검사: 섭취식품 낱말 → 검사(12.4. 사용자 요청: 광어회 → 쿠도아)
  //   쿠도아: 지침 p.126(광어 생식), 노로바이러스: 지침 p.58·59(굴·엽경채는 노로바이러스 검사 요청), 매뉴얼 p.35 예시 '*노로바이러스(배추김치)'
  //   A형 간염바이러스: 지침 p.59 바.(의심될 때 검사), p.116(조개젓 등). 잠복기로 제외된 원인체는 요청하지 않음
  const TESTS = KB.agents.TESTS;     // 섭취식품 낱말 → 추가 검사(kb/agents.json TEST.*)
  // 후보 원인체별로 환경조사(조사표)에서 먼저 볼 항목 — 지원단 정리(지침 〈참고 5〉 p.64 오염경로, 제5장 원인체별 특징 참고). 자문 확인 대상
  const CHECK = KB.agents.CHECK;     // 후보 원인체 → 조사표 확인점(지원단 정리, 자문 확인 대상)
  const testsFor = (name, off) => TESTS.filter(T => !(off || []).some(a => a.k === T.ag) && T.w.some(w => hit(String(name), w)));
  const fmtH = h => h < 48 ? `${h < 10 ? Math.round(h * 10) / 10 : Math.round(h)}시간` : `${Math.round(h / 24 * 10) / 10}일(${Math.round(h)}시간)`;
  // 공통 검체 채취 원칙. when: 'meal' 집단급식소만, 'nomeal' 집단급식소가 아닌 곳만, 없으면 모든 사건
  //  보존식 보관은 집단급식소 설치·운영자 준수사항(식품위생법 제88조제2항제2호)이라, 음식점 등은 지침 〈참고 3〉 순서로 식품 검체를 고른다
  const COMMON = KB.agents.COMMON;   // 공통 검체 채취 원칙(kb/agents.json AGENT.COMMON.*)
  // meal: true 집단급식소, false 그 밖, null 모름(둘 다 보여 줌)
  const common = meal => COMMON.filter(x => !x[3] || meal == null || (x[3] === 'meal') === meal);
  global.Agents = { A, rank, fmtH, COMMON, common, TESTS, testsFor, CHECK };
})(window);
