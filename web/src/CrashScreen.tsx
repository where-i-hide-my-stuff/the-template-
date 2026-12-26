import { Component, ReactNode } from 'react';

// Shown instead of a blank page when a screen crashes. React only offers this as a class
export class CrashScreen extends Component<{ children: ReactNode }, { crashed: boolean }> {
  state = { crashed: false };

  static getDerivedStateFromError() {
    return { crashed: true };
  }

  render() {
    if (!this.state.crashed) return this.props.children;
    return (
      <main role="alert">
        <h1>Something went wrong</h1>
        <p>This page stopped working. Reload it to try again.</p>
        <button onClick={() => location.reload()}>Reload the page</button>
      </main>
    );
  }
}
