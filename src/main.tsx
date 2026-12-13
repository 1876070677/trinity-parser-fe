import ReactDOM from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from './lib/queryClient'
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

ReactDOM.createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={queryClient}>
    <App />
  </QueryClientProvider>
)
