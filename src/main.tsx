import { Component, StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import 'pretendard/dist/web/variable/pretendardvariable.css'
import './style.css'
import App from './App.tsx'
import { saveSession } from './session.ts'
import { remoteAgent } from './llmAgent.ts'

// The relay URL is public; the API key stays on the relay server.
const coachUrl = import.meta.env.VITE_COACH_URL?.trim()

class AppBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false, storageError: false }
  static getDerivedStateFromError() { return { failed: true } }

  render() {
    if (!this.state.failed) return this.props.children
    return <div role="alert" className="card m-auto max-w-md p-6">
      <h2>탐구 화면을 불러오지 못했습니다.</h2>
      <p className="my-4">새로고침 후에도 계속되면 이 탭의 모든 탐구 기록을 삭제하고 다시 시작할 수 있습니다.</p>
      <button className="secondary" onClick={() => location.reload()}>새로고침</button>
      <button className="primary danger mt-3" onClick={() => {
        if (!confirm('탐구 기록과 설정을 모두 삭제할까요?')) return
        try { saveSession(null) }
        catch { this.setState({ storageError: true }); return }
        location.reload()
      }}>기록 삭제 후 다시 시작</button>
      {this.state.storageError && <p className="bad">브라우저 저장 권한을 확인하세요.</p>}
    </div>
  }
}

createRoot(document.getElementById('root')!).render(<StrictMode><AppBoundary><App remote={coachUrl ? remoteAgent(coachUrl) : undefined}/></AppBoundary></StrictMode>)
