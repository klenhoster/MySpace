import { Component, StrictMode, type ErrorInfo, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

class Boundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) { return { error } }
  componentDidCatch(e: Error, i: ErrorInfo) { console.error(e, i) }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-10 text-center">
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p className="selectable max-w-lg text-muted">{this.state.error.message}</p>
        <button className="rounded-lg bg-accent px-4 py-2 font-medium text-white" onClick={() => window.location.reload()}>Reload MySpace</button>
      </div>
    )
  }
}

createRoot(document.getElementById('root')!).render(<StrictMode><Boundary><App /></Boundary></StrictMode>)
