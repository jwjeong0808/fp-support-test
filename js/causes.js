/* causes.js — 지침 제3장 Ⅲ p.80 '추정 원인'과 조사표 관찰 결과 보기의 짝(추정 원인 후보).
   - 원인 확정이 아니다. 화면과 보고서에는 회색 '후보'로만 보이고, 담당자가 확인해 다시 쓴다.
   - 짝은 지원단 해석(표준화 자문 표준-6 확인 대상). 짝이 없는 보기는 후보를 내지 않는다. */
(function (global) {
  const TYPE = global.KB.causes.TYPE;
  const C = global.KB.causes.C;
  // '원인인자|관찰 결과 보기' → 추정 원인
  const MAP = global.KB.causes.MAP;
  const of = (no, labels) => [...new Set((Array.isArray(labels) ? labels : []).map(l => MAP[no + '|' + l]).filter(Boolean))];
  const label = code => `${TYPE[C[code][0]].n} - ${C[code][1]}`;
  // 여러 원인인자의 후보를 원인별로 묶음: [{code, text, nos:[...]}]
  function collect(entries) {
    const by = {};
    entries.forEach(([no, labels]) => of(no, labels).forEach(c => { (by[c] = by[c] || []).push(no); }));
    return Object.keys(C).filter(c => by[c]).map(c => ({ code: c, type: C[c][0], text: label(c), nos: by[c] }));
  }
  global.Causes = { TYPE, C, MAP, of, label, collect };
})(window);
