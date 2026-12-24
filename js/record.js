/* record.js — 현장 기록 저장(이 기기 브라우저)
   - 휴대폰 화면: 사건·장소별로 localStorage(fp-m:사건ID:장소)에 저장. PC 보고서 1단계 '이 PC의 현장 기록'이 같은 저장소에서 바로 읽는다.
   - 12.8. 기록 파일(.fpcase) 만들기·불러오기와 PIN 암호화는 삭제(서버 구축 후에는 서버에 저장).
   - 업소명·개인정보·사진은 넣지 않는다. */
(function (global) {
  const KEY = (c, place) => `fp-m:${c || 'demo'}:${place || 1}`;
  function load(c, place) { try { return JSON.parse(localStorage.getItem(KEY(c, place))) || null; } catch (e) { return null; } }
  function save(c, place, data) { try { localStorage.setItem(KEY(c, place), JSON.stringify(data)); return true; } catch (e) { return false; } }
  function clear(c, place) { try { localStorage.removeItem(KEY(c, place)); } catch (e) { /* 무시 */ } }

  function device() { try { let d = localStorage.getItem('fp-device'); if (!d) { d = 'D-' + Math.random().toString(36).slice(2, 8).toUpperCase(); localStorage.setItem('fp-device', d); } return d; } catch (e) { return 'D-UNKNOWN'; } }
  global.FpRecord = { KEY, load, save, clear, device };
})(window);
