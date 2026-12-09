import { Component, useState } from "react";

// §12 Error boundaries must be class components (there is no hook equivalent yet).
export class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {           // render the fallback on the next render
    return { error };
  }

  componentDidCatch(error, info) {                   // side effects: report it (New Relic, Sentry, …)
    this.props.onError?.(error, info);
  }

  reset = () => this.setState({ error: null });

  render() {
    const { error } = this.state;
    if (error) {
      return this.props.fallback
        ? this.props.fallback(error, this.reset)
        : <div role="alert">Something broke: {error.message} <button onClick={this.reset}>retry</button></div>;
    }
    return this.props.children;
  }
}

export function Bomb({ explode }) {
  if (explode) throw new Error("💥 boom");
  return <p>Bomb is safe</p>;
}

export function BombDemo() {
  const [explode, setExplode] = useState(false);
  return (
    <ErrorBoundary
      fallback={(err, reset) => (
        <div role="alert">
          Caught: {err.message}{" "}
          <button onClick={() => { setExplode(false); reset(); }}>reset</button>
        </div>
      )}
    >
      <Bomb explode={explode} />
      <button onClick={() => setExplode(true)}>explode</button>
    </ErrorBoundary>
  );
}
