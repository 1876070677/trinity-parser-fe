import ReactDOM from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from './lib/queryClient'
import { setupPwa } from './lib/pwa'
// 저장된 테마(또는 기기 다크모드 설정)를 첫 화면 전에 적용한다. 로그인 화면처럼 토글이 늦게 불러와지는 화면에서도 맞도록 여기서 불러온다.
import './lib/theme'
import { installDemoFetch } from './lib/demo'
import './index.css'
import App from './App.tsx'

// 배포는 이전 버전 파일을 지우고 새로 올린다. 그 전에 열어 둔 탭이 아직 안 받은 페이지 파일을 요청하면 실패하므로,
// 한 번 새로고침해서 새 버전을 받게 한다. 새로고침 직후에도 또 실패하면(파일이 정말 없음) 반복하지 않는다.
const CHUNK_RELOAD_KEY = 'chunk-reload-at'
const CHUNK_RELOAD_COOLDOWN_MS = 10_000

window.addEventListener('vite:preloadError', (event) => {
  const lastReloadAt = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) ?? 0)
  if (Date.now() - lastReloadAt < CHUNK_RELOAD_COOLDOWN_MS) return
  event.preventDefault()
  sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()))
  window.location.reload()
})

// 홈 화면 설치(PWA): 설치 이벤트를 받아 두고, 배포 빌드에서 서비스 워커를 등록한다.
setupPwa()

// 데모 모드(계정 없이 체험)일 때 API 요청에 예시 데이터로 답한다. 데모가 아니면 요청을 건드리지 않는다.
installDemoFetch()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={queryClient}>
    <App />
  </QueryClientProvider>
)
