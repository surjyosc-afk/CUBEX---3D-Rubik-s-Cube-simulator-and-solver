import React, { useEffect } from 'react';
import { MainLayout } from './components/layout/MainLayout';
import { solverWorkerClient } from './engine/solver/SolverWorker';
import { useKeyboard } from './hooks/useKeyboard';
import { useCubeStore } from './store/cubeStore';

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

  return <MainLayout />;
};

export default App;
