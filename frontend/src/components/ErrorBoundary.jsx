import { Component } from 'react'

// Last line of defence: if a page throws while rendering, show a message instead of a blank white screen.
export default class ErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() { return { failed: true } }

  componentDidCatch(error) { console.error('Page crashed:', error) }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center', fontFamily: 'system-ui, sans-serif', color: '#0b3b2c', background: '#f3f9ec' }}>
        <div style={{ maxWidth: 420 }}>
          <h1 style={{ margin: '0 0 8px' }}>Something went wrong</h1>
          <p style={{ margin: '0 0 20px', color: '#5b6b64' }}>The page could not be shown. Please reload. If it keeps happening, try again in a minute.</p>
          <button onClick={() => window.location.assign('/')} style={{ background: '#e9622e', color: '#fff', border: 0, borderRadius: 99, padding: '12px 26px', fontWeight: 800, cursor: 'pointer' }}>Reload the site</button>
        </div>
      </div>
    )
  }
}
