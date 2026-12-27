import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  failed: boolean
}

/**
 * Last-resort fallback so an unexpected render error never leaves a blank screen.
 * Saved progress stays in localStorage; "Back to Lobby" simply reloads the game.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error('Paragon Parlor recovered from an error', error, info.componentStack)
  }

  private reload = (): void => {
    window.location.reload()
  }

  render(): ReactNode {
    if (!this.state.failed) return this.props.children
    return (
      <div className="studio">
        <div className="phone">
          <div className="screen error-screen" data-testid="error-screen" role="alert">
            <div className="banner">
              <h1 style={{ fontSize: 44 }}>OOPS!</h1>
              <p>PARAGON PARLOR</p>
            </div>
            <div className="panel">
              <p className="meta">
                Something went wrong while opening the parlor. Your saved progress is safe.
              </p>
            </div>
            <div className="title-actions">
              <button className="comic-btn crimson" data-testid="error-reload" onClick={this.reload}>
                BACK TO LOBBY
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }
}
