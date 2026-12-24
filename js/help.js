/* help.js — 부연 설명은 화면에 늘어놓지 않고 '?' 단추로 접어 둔다.
   사용: <button class="qhelp" type="button" data-help="설명">?</button> → 누르면 바로 아래에 말풍선, 다시 누르거나 다른 곳을 누르면 닫힘 */
(function () {
  let open = null;
  const close = () => { if (open) { open.b.setAttribute('aria-expanded', 'false'); open.box.remove(); open = null; } };
  document.addEventListener('click', e => {
    const b = e.target.closest('.qhelp');
    if (!b) { if (open && !e.target.closest('.qhelp-box')) close(); return; }
    e.preventDefault(); e.stopPropagation();
    if (open && open.b === b) { close(); return; }
    close();
    const box = document.createElement('div'); box.className = 'qhelp-box'; box.setAttribute('role', 'note'); box.innerHTML = b.dataset.help;
    const host = b.closest('.card-h, .field-label, .m-sec-h, .m-item-t, h3, h4, .cause-cand, .sample-cue, .q-help-host') || b.parentElement;
    host.insertAdjacentElement('afterend', box);
    b.setAttribute('aria-expanded', 'true'); open = { b, box };
  }, true);
})();
