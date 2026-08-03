import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

type Props = { children: ReactNode; routeKey?: string };
type State = { error: Error | null };

/**
 * React error boundary scoped to a single admin route. Prevents a render
 * failure inside one panel (e.g. MapsDiagnostics hitting React error #185)
 * from tearing down the entire admin shell — the sidebar, header, and
 * other routes stay usable. Resets when the active route changes.
 */
export class AdminRouteBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidUpdate(prev: Props) {
    if (prev.routeKey !== this.props.routeKey && this.state.error) {
      this.setState({ error: null });
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Surface to console + any error reporter attached to window.
    console.error("[admin-route-boundary] render failure", {
      route: this.props.routeKey,
      message: error.message,
      stack: error.stack,
      componentStack: info.componentStack,
    });
  }

  reset = () => this.setState({ error: null });

  render() {
    if (!this.state.error) return this.props.children;
    const msg = this.state.error.message || "This admin page hit an unexpected error.";
    return (
      <section
        data-testid="admin-route-boundary-fallback"
        className="mx-auto max-w-xl rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center"
      >
        <div className="mx-auto mb-3 grid size-10 place-items-center rounded-full bg-destructive/10 text-destructive">
          <AlertTriangle className="size-5" />
        </div>
        <h2 className="text-lg font-bold">This page couldn&apos;t render</h2>
        <p className="mt-1 text-sm text-muted-foreground">{msg}</p>
        <p className="mt-2 text-xs text-muted-foreground">
          The rest of the admin panel is still available in the sidebar.
        </p>
        <button
          onClick={this.reset}
          className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          <RefreshCw className="size-4" /> Try again
        </button>
      </section>
    );
  }
}
