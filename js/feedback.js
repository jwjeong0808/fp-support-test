/* feedback.js — 의견·질문 남기기(12.7. 작업 F). PC·휴대폰 같이 씀
   - data-fb="항목 ID"가 붙은 곳(관계 법령 줄, 출동 준비 항목, 조사표 '확인할 것', 원인물질 후보 창, 현장 조치 카드, 응대 문구)에 작은 '의견' 단추
   - 화면 맨 아래 '업무 질문 남기기'
   - 보내기 = 메일 작성 화면 열기(mailto). 받는 주소는 window.SUPPORT_MAIL(지원단 대표 메일, 확정 전이면 빈칸)
   - 이 기기에도 보낸 목록을 남김(localStorage 'fp-feedback'). 개인정보·업소 정보는 쓰지 말라고 안내 */
(function (g) {
  const TYPES = ['틀림', '애매함', '현장과 다름', '기타'];
  const KEY = 'fp-feedback';
  const ver = () => `시스템 ${(g.CaseModel && CaseModel.APP) || ''} · 지식 데이터 ${(g.KB && KB.version) || ''}`;
  const screen = () => { const h = document.getElementById('m-h1'); if (h) return '휴대폰 ' + h.textContent.trim();
    const t = document.querySelector('.pc-tab[aria-selected="true"]'); return (t ? 'PC ' + t.textContent.replace(/^\d/, '').trim() : document.title.split('·')[0].trim()); };
  const facility = () => { const q = new URLSearchParams(location.hash.slice(1)), code = q.get('b') || (g.CaseAPI && CaseAPI.cur && CaseAPI.cur.report.bizType) || '';
    const b = g.CaseModel && CaseModel.BIZ_TYPES.find(x => x.code === code); return b ? b.label : '시설 미정'; };
  const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const keep = rec => { try { const l = JSON.parse(localStorage.getItem(KEY) || '[]'); l.push(rec); localStorage.setItem(KEY, JSON.stringify(l.slice(-200))); } catch (e) { /* 무시 */ } };

  // 창
  const box = document.createElement('div'); box.className = 'fb-wrap'; box.hidden = true;
  box.innerHTML = `<div class="fb-dlg" role="dialog" aria-modal="true" aria-labelledby="fb-h"><h3 id="fb-h"></h3><p class="fb-id" id="fb-id"></p>
    <div class="fb-types" id="fb-types">${TYPES.map((t, i) => `<label><input type="radio" name="fb-type" value="${t}"${i ? '' : ' checked'}> ${t}</label>`).join('')}</div>
    <input class="fb-in" id="fb-one" maxlength="200" placeholder="한 줄 의견"><textarea class="fb-in" id="fb-q" rows="4" placeholder="업무 질문"></textarea>
    <label class="fb-ctx" id="fb-ctx-l"><input type="checkbox" id="fb-ctx" checked> <span id="fb-ctx-t"></span></label>
    <p class="fb-warn">개인정보·업소 이름은 쓰지 마세요.</p>
    <div class="fb-act"><button type="button" class="btn" id="fb-cancel">취소</button><button type="button" class="btn btn-primary" id="fb-send">메일로 보내기</button></div></div>`;
  const $ = id => box.querySelector('#' + id);
  let mode = 'fb', item = '';
  function open(m, id) { mode = m; item = id || '';
    $('fb-h').textContent = m === 'fb' ? '의견 남기기' : '업무 질문 남기기';
    $('fb-id').textContent = m === 'fb' ? `항목 ${item} · ${screen()}` : '';
    $('fb-types').hidden = m !== 'fb'; $('fb-one').hidden = m !== 'fb'; $('fb-q').hidden = m === 'fb'; $('fb-ctx-l').hidden = m === 'fb';
    $('fb-ctx-t').textContent = `현재 단계·시설 조건 함께 보내기(${screen()} · ${facility()})`;
    $('fb-one').value = ''; $('fb-q').value = ''; box.hidden = false; (m === 'fb' ? $('fb-one') : $('fb-q')).focus(); }
  function mailto() {
    const to = g.SUPPORT_MAIL || '';
    if (mode === 'fb') { const type = (box.querySelector('[name=fb-type]:checked') || {}).value || '';
      return { to, subject: `[시스템 의견] ${item}`, body: [`항목 ID: ${item}`, ver(), `화면: ${screen()}`, `유형: ${type}`, `의견: ${$('fb-one').value.trim()}`, '', '(개인정보·업소 정보는 쓰지 마세요)'].join('\n'), rec: { kind: '의견', item, type, text: $('fb-one').value.trim() } }; }
    const ctx = $('fb-ctx').checked ? [`단계: ${screen()}`, `시설 조건: ${facility()}`] : [];
    return { to, subject: '[업무 질문]', body: [$('fb-q').value.trim(), '', ...ctx, ver(), '', '(개인정보·업소 정보는 쓰지 마세요)'].join('\n'), rec: { kind: '질문', text: $('fb-q').value.trim(), ctx: ctx.join(' / ') } };
  }
  function send() { const m = mailto(); if (!m.rec.text) { (mode === 'fb' ? $('fb-one') : $('fb-q')).focus(); return; }
    const url = `mailto:${encodeURIComponent(m.to)}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}`;
    keep(Object.assign({ at: new Date().toISOString(), kb: (g.KB || {}).version }, m.rec));
    box.dataset.lastMailto = url; box.hidden = true;
    const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); try { a.click(); } catch (e) { /* 무시 */ } a.remove();
    if (typeof g.toast === 'function') g.toast(m.to ? '메일 작성 화면을 열었습니다' : '메일 작성 화면을 열었습니다. 받는 주소(지원단 메일)를 넣어 보내 주세요'); }

  // '의견' 단추 붙이기: data-fb가 있는 곳마다 한 번
  function decorate(root) { (root.querySelectorAll ? root : document).querySelectorAll('[data-fb]').forEach(el => {
    if (!el.dataset.fb || el.querySelector(':scope > .fb-btn')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'fb-btn'; b.textContent = '의견'; b.dataset.fbOpen = el.dataset.fb; b.setAttribute('aria-label', '이 항목에 의견 남기기'); el.appendChild(b); }); }
  function init() {
    document.body.appendChild(box); decorate(document);
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.matches && n.matches('[data-fb]')) decorate(n.parentNode || document); decorate(n); } }))).observe(document.body, { childList: true, subtree: true });
    const v = document.getElementById('ver-line'); if (v && !document.getElementById('fb-ask')) { const q = document.createElement('p'); q.className = 'fb-ask-p'; q.innerHTML = '<button type="button" class="fb-ask" id="fb-ask">업무 질문 남기기</button>'; v.after(q); }
    document.addEventListener('click', e => { const o = e.target.closest('[data-fb-open]'); if (o) { e.preventDefault(); e.stopPropagation(); const h = o.closest('[data-fb]'); open('fb', (h && h.dataset.fb) || o.dataset.fbOpen); return; }
      if (e.target.closest('#fb-ask')) { e.preventDefault(); open('q'); } }, true);
    $('fb-cancel').addEventListener('click', () => { box.hidden = true; }); $('fb-send').addEventListener('click', send);
    box.addEventListener('click', e => { if (e.target === box) box.hidden = true; });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) box.hidden = true; });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else setTimeout(init, 0);
  g.Feedback = { open, list: () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } } };
})(window);
