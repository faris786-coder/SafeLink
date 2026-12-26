import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("SafeLink crashed:", error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gray-50 p-6 text-center dark:bg-gray-950">
          <span className="text-4xl">⚠️</span>
          <h1 className="font-serif text-xl font-semibold">Something went wrong</h1>
          <p className="max-w-sm text-sm text-gray-500">
            SafeLink hit an unexpected error. Your offline data is safe on this device either way.
          </p>
          <button
            onClick={() => {
              this.setState({ error: null });
              window.location.href = "/";
            }}
            className="rounded-lg bg-brand-700 px-4 py-2 font-bold text-white"
          >
            Back to Mesh Status
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
