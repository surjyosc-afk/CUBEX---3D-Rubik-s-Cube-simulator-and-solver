import React, { Component, type ErrorInfo, type ReactNode, useEffect } from 'react';
import { MainLayout } from './components/layout/MainLayout';
import { solverWorkerClient } from './engine/solver/SolverWorker';
import { useKeyboard } from './hooks/useKeyboard';
import { useCubeStore } from './store/cubeStore';

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Unexpected application error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('CUBEX Application Error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] bg-[#09090b] text-zinc-100 flex flex-col items-center justify-center p-6 text-center gap-4">
          <div className="text-lg font-bold tracking-wider text-white">CUBEX</div>
          <p className="text-sm text-rose-300 max-w-md">{this.state.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="h-9 px-4 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold cursor-pointer"
          >
            Reload Application
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export const App: React.FC = () => {
  useKeyboard();

  useEffect(() => {
    // Warm up Kociemba pruning tables in background Web Worker on mount
    void solverWorkerClient.warmup().catch(() => {
      // Errors will surface on explicit solve if worker fails
    });
    return () => {
      useCubeStore.getState().disposeTimers();
    };
  }, []);

  return (
    <AppErrorBoundary>
      <MainLayout />
    </AppErrorBoundary>
  );
};

export default App;
