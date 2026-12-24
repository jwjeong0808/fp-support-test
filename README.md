# 식중독 대응 지원시스템 · 시험 서버판 (2026.12.24.)

지원단 내부 시험용. **가상 사건만 입력하고, 실제 사건·개인정보·업소명은 입력하지 않는다.**

- 화면: 이 폴더 전체를 정적 호스팅(GitHub Pages 등)에 올린다. 첫 화면은 `index.html`
- 저장: Supabase(서울) 표 `public.fp_docs`. 로그인한 본인 자료만 읽고 씀(행 단위 보안)
- 설정: `js/srv-config.js`에 Project URL과 공개(publishable) 키. secret·service_role 키는 넣지 않는다
- 계정: Supabase Authentication > Users에서 지원단이 추가(가입 막음)
- 로그아웃(머리줄 LOGOUT)하면 그 기기의 기록도 지운다. 함께 쓰는 PC에서는 꼭 로그아웃
- 원문 PDF: 공개 자료만 넣음. 환경조사 결과보고서 작성매뉴얼 PDF는 넣지 않음(쪽수만 표시)
- 검색 차단: robots.txt, noindex
- 원본: 작업 폴더 `프로토타입_1209기준_작업중\프로토타입`(기기 저장판). 이 판은 원본에 `vendor/supabase.js`, `js/srv-config.js`, `js/srv-sync.js`를 더하고 index.html·refs.js·kb.js·도움말 문구를 고친 것
