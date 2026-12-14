// 다크모드: 화면을 그리기 전에 테마를 정해 깜빡임(흰 화면 → 검은 화면)을 막는다.
// 서버의 보안 정책(CSP)이 HTML 안의 인라인 스크립트를 막으므로 별도 파일로 둔다. src/lib/theme.ts 와 같은 키를 쓴다.
(function () {
  try {
    var saved = localStorage.getItem('theme');
    var dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (dark) document.documentElement.classList.add('dark');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#0B0B0D' : '#F5F5F7');
  } catch (e) {}
})();
