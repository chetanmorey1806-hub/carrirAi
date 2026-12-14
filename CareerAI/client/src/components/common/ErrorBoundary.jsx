import { Component } from 'react';

export default class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { console.error(error); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="min-h-screen grid place-items-center p-6 text-center">
        <div><h1 className="text-xl font-bold">This page ran into a problem</h1><p className="muted my-3">Your saved data is not affected.</p>
          <button className="brand-gradient rounded-xl px-5 py-2.5 font-bold text-white" onClick={() => window.location.assign('/')}>Reload CareerAI</button></div>
      </div>
    );
  }
}
