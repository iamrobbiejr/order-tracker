import { Component, type ReactNode } from 'react'

/** Shows a friendly screen instead of a blank page if something breaks. Data is never touched. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="welcome">
        <div className="welcome-top"><h1>Something went wrong</h1></div>
        <div className="welcome-body">
          <div className="card stack">
            <p>Your data is safe on this phone. Please reload the app.</p>
            <p className="caption muted">{this.state.error.message}</p>
            <button className="btn btn-primary" onClick={() => location.reload()}>Reload</button>
          </div>
        </div>
      </div>
    )
  }
}
