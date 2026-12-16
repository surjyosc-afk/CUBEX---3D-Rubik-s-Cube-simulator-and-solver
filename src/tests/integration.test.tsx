import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MainLayout } from '../components/layout/MainLayout';
import { useKeyboard } from '../hooks/useKeyboard';
import { useCubeStore } from '../store/cubeStore';
import { useSettingsStore } from '../store/settingsStore';

// Mock heavy WebGL 3D Canvas in jsdom unit integration test while testing all real store/UI wiring
vi.mock('../components/cube/CubeScene', () => ({
  CubeScene: () => React.createElement('div', { 'data-testid': 'mock-cube-scene' }, '3D Cube'),
}));

vi.mock('../components/panels/TutorialPanel', () => ({
  TutorialPanel: ({ open, onClose }: { open: boolean; onClose: () => void }) =>
    open
      ? React.createElement(
          'div',
          { role: 'dialog', 'aria-label': 'Interactive CUBEX Tutorial' },
          React.createElement('button', { onClick: onClose }, 'Close Tutorial')
        )
      : null,
}));

const TestAppShell: React.FC = () => {
  useKeyboard();
  return React.createElement(MainLayout);
};

describe('CUBEX UI Integration Tests', () => {
  beforeEach(() => {
    useCubeStore.getState().resetCube();
    useSettingsStore.getState().resetStatistics();
    useSettingsStore.getState().setSpeed(1);
  });

  it('executes manual moves, undo, redo, reset, and keyboard shortcuts without camera mutating cubeVersion', () => {
    render(React.createElement(TestAppShell));

    const initialVersion = useCubeStore.getState().cubeVersion;

    // Camera reset does NOT increment cubeVersion
    fireEvent.click(screen.getByTitle('Reset camera view'));
    expect(useCubeStore.getState().cubeVersion).toBe(initialVersion);

    // Click manual move button R
    fireEvent.click(screen.getByRole('button', { name: 'Execute move R' }));
    expect(useCubeStore.getState().activeAnimation?.move).toBe('R');
    act(() => {
      useCubeStore.getState().commitAnimatedMove(useCubeStore.getState().activeAnimation!);
    });
    expect(useCubeStore.getState().isCubeSolved).toBe(false);
    expect(useCubeStore.getState().cubeVersion).toBe(initialVersion + 1);

    // Keyboard shortcut Shift+U => U'
    fireEvent.keyDown(window, { key: 'U', shiftKey: true });
    expect(useCubeStore.getState().activeAnimation?.move).toBe("U'");
    act(() => {
      useCubeStore.getState().commitAnimatedMove(useCubeStore.getState().activeAnimation!);
    });
    expect(useCubeStore.getState().moveHistory).toHaveLength(2);

    // Undo via button
    fireEvent.click(screen.getByRole('button', { name: /Undo/i }));
    act(() => {
      useCubeStore.getState().commitAnimatedMove(useCubeStore.getState().activeAnimation!);
    });
    expect(useCubeStore.getState().moveHistory).toHaveLength(1);
    expect(useCubeStore.getState().redoHistory).toHaveLength(1);

    // Redo via Ctrl+Y
    fireEvent.keyDown(window, { key: 'y', ctrlKey: true });
    act(() => {
      useCubeStore.getState().commitAnimatedMove(useCubeStore.getState().activeAnimation!);
    });
    expect(useCubeStore.getState().moveHistory).toHaveLength(2);

    // Reset cube
    fireEvent.click(screen.getByTitle('Reset to solved cube'));
    expect(useCubeStore.getState().isCubeSolved).toBe(true);
    expect(useCubeStore.getState().moveHistory).toHaveLength(0);
  });

  it('ignores keyboard shortcuts when typing inside an input element', () => {
    render(React.createElement(TestAppShell));

    fireEvent.click(screen.getByRole('button', { name: 'Custom' }));
    const input = screen.getByLabelText(/Length/i);
    fireEvent.keyDown(input, { key: 'R' });
    expect(useCubeStore.getState().activeAnimation).toBeNull();
  });

  it('switches speed options and opens Statistics, Settings, and Tutorial modals', async () => {
    render(React.createElement(TestAppShell));

    fireEvent.click(screen.getByRole('button', { name: '2x' }));
    expect(useSettingsStore.getState().selectedSpeed).toBe(2);

    fireEvent.click(screen.getByRole('button', { name: /Statistics/i }));
    expect(screen.getByRole('dialog', { name: 'Session Statistics' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    fireEvent.click(screen.getByRole('button', { name: /Settings/i }));
    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    fireEvent.click(screen.getByRole('button', { name: /How to Play/i }));
    expect(
      await screen.findByRole('dialog', { name: 'Interactive CUBEX Tutorial' })
    ).toBeInTheDocument();
  });

  it('displays collapsible Solution Analysis telemetry when a solution is computed', async () => {
    render(React.createElement(TestAppShell));

    fireEvent.click(screen.getByRole('button', { name: 'Execute move R' }));
    act(() => {
      useCubeStore.getState().commitAnimatedMove(useCubeStore.getState().activeAnimation!);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Execute move U' }));
    act(() => {
      useCubeStore.getState().commitAnimatedMove(useCubeStore.getState().activeAnimation!);
    });

    await act(async () => {
      await useCubeStore.getState().startAutoSolve();
    });

    const toggle = screen.getByRole('button', { name: /Solution Analysis/i });
    expect(toggle).toBeInTheDocument();
    fireEvent.click(toggle);

    expect(screen.getByText(/Optimal \(IDA\* \+ PDB\)/i)).toBeInTheDocument();
    expect(screen.getByText('HTM')).toBeInTheDocument();
    expect(screen.getByText(/Available \(2 moves\)/i)).toBeInTheDocument();
  });
});
