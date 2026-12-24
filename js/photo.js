/* photo.js — 현장 사진 찍기(휴대폰 카메라). 사진은 이 휴대폰의 다운로드에만 저장하고 시스템·기록 파일에는 넣지 않는다.
   Photo.take(caseId, label, done): 카메라를 열고, 찍으면 '사건{번호}_{label}_{시각}.jpg'로 저장한 뒤 done(파일 이름) */
(function (global) {
  function take(caseId, label, done) {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*'; inp.setAttribute('capture', 'environment'); inp.style.display = 'none';
    inp.addEventListener('change', () => {
      const f = inp.files[0]; inp.remove(); if (!f) return;
      const d = new Date(), p = n => String(n).padStart(2, '0');
      const name = `사건${caseId || '예시'}_${label}_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.jpg`;
      const url = URL.createObjectURL(f), a = document.createElement('a');
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      if (done) done(name);
    });
    document.body.appendChild(inp); inp.click();
  }
  global.Photo = { take };
})(window);
