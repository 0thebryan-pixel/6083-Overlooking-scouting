// Front-end: catches a crash anywhere in the app and shows a "Reload" screen instead of a
// blank page. Scouting data is saved in the browser, so reloading loses nothing.
import { Component, type ReactNode } from 'react'

interface State { error?: Error }

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = {}

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  render() {
    if (!this.state.error) return this.props.children
    const zh = (localStorage.getItem('scout.lang') ?? 'zh-TW') !== 'en'
    return (
      <div role="alert" style={{ padding: 24, fontFamily: 'system-ui, sans-serif', maxWidth: 480, margin: '0 auto' }}>
        <h1 style={{ fontSize: 20 }}>{zh ? '發生錯誤' : 'Something went wrong'}</h1>
        <p>{zh ? '你的資料已儲存。請重新載入以繼續。' : 'Your data is saved. Reload to keep going.'}</p>
        <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12, opacity: 0.7 }}>{String(this.state.error.message)}</pre>
        <button type="button" onClick={() => location.reload()} style={{ padding: '12px 20px', fontSize: 16 }}>
          {zh ? '重新載入' : 'Reload'}
        </button>
      </div>
    )
  }
}
