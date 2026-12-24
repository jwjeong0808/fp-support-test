#!/usr/bin/env node
/* build-kb.js — kb/*.json(원본)을 검사해 js/kb.js(화면이 읽는 파일) 하나로 묶는다.
   쓰는 법: node kb/build-kb.js   (형식 오류가 있으면 이유를 보여 주고 실패, js/kb.js는 바꾸지 않음)
   - 화면은 file://에서도 열려야 하므로 JSON을 fetch로 읽지 않고 window.KB 스크립트로 만든다.
   - 항목 공통 칸: id, type, basis, source[], status, reviewed{date,by}, note (작업지시 5-1)
   - status '폐기'는 화면에 넣지 않음. id는 한 번 정하면 바꾸지 않음 */
const fs = require('fs'), path = require('path');
const DIR = __dirname, OUT = path.join(DIR, '..', 'js', 'kb.js');
const VERSION = 'KB-2026.12.07';
const TYPES = ['law', 'agent', 'test', 'action', 'cause', 'survey-item', 'survey-opt', 'prep', 'team', 'notice', 'code', 'script', 'stat'];
const BASIS = ['지침', '법령', '자문', '지원단 설정', '매뉴얼', '연구', '통계'], STATUS = ['사용', '보류', '폐기'];
const ID = /^[A-Z0-9][A-Z0-9가-힣._\-]*$/;
const errs = [], ids = new Map();
const src = JSON.parse(fs.readFileSync(path.join(DIR, 'sources.json'), 'utf8')), DOCS = new Set(src.docs.map(d => d.doc));
const KB = { version: VERSION, index: {} };
for (const f of fs.readdirSync(DIR).filter(f => /\.json$/.test(f) && f !== 'sources.json').sort()) {
  let d; try { d = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')); } catch (e) { errs.push(`${f}: JSON 형식 오류 ${e.message}`); continue; }
  const name = f.replace(/\.json$/, '').replace(/-(\w)/g, (_, c) => c.toUpperCase()), out = {};
  for (const [set, s] of Object.entries(d.sets || {})) {
    if (!['list', 'map', 'value'].includes(s.shape)) errs.push(`${f} ${set}: shape는 list/map/value`);
    const live = [];
    (s.items || []).forEach((it, i) => { const at = `${f} ${set}[${i}] ${it.id || ''}`;
      if (!it.id || !ID.test(it.id)) errs.push(`${at}: id 형식(영문 대문자·숫자·점·하이픈)`);
      else if (ids.has(it.id)) errs.push(`${at}: id 중복(${ids.get(it.id)})`); else ids.set(it.id, f + ' ' + set);
      if (!TYPES.includes(it.type)) errs.push(`${at}: type '${it.type}'`);
      if (!BASIS.includes(it.basis)) errs.push(`${at}: basis '${it.basis}'`);
      if (!STATUS.includes(it.status)) errs.push(`${at}: status '${it.status}'`);
      if (!Array.isArray(it.source)) errs.push(`${at}: source는 배열`);
      else it.source.forEach(x => { if (!DOCS.has(x.doc)) errs.push(`${at}: source.doc '${x.doc}'가 sources.json에 없음`); });
      if (!('value' in it)) errs.push(`${at}: value 없음`);
      if (s.shape === 'map' && it.key === undefined) errs.push(`${at}: map 항목에 key 없음`);
      KB.index[it.id] = { file: f, set, basis: it.basis, status: it.status, source: it.source };
      if (it.status !== '폐기') live.push(it); });
    const v = it => (it.value && typeof it.value === 'object' && !Array.isArray(it.value)) ? Object.assign({}, it.value, { kbId: it.id }) : it.value;
    out[set] = s.shape === 'list' ? live.map(v) : s.shape === 'map' ? Object.fromEntries(live.map(it => [it.key, v(it)])) : (live[0] ? live[0].value : null);
  }
  KB[name] = out;
}
KB.sources = src.docs;
if (errs.length) { console.error('kb 형식 오류 ' + errs.length + '건\n' + errs.slice(0, 40).join('\n')); process.exit(1); }
fs.writeFileSync(OUT, `/* kb.js — kb/*.json에서 만든 파일(직접 고치지 않음). node kb/build-kb.js로 다시 만듦. ${VERSION} */\nwindow.KB = ${JSON.stringify(KB)};\n`);
console.log(`js/kb.js 만듦: ${VERSION}, 항목 ${ids.size}개, ${(fs.statSync(OUT).size / 1024).toFixed(0)}KB`);
