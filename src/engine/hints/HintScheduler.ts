import { HINT_INTERVAL_SECONDS } from '../../utils/constants';

export interface HintSchedulerCallbacks {
  onTick: (secondsRemaining: number) => void;
  onTriggerHint: () => void;
}

/**
 * Deterministic 15-second interval hint scheduler.
 * Supports pause, resume, reset, and clean disposal, and works with Vitest fake timers.
 */
export class HintScheduler {
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private remainingSeconds: number = HINT_INTERVAL_SECONDS;
  private running = false;
  private paused = false;
  private callbacks: HintSchedulerCallbacks;

  constructor(callbacks: HintSchedulerCallbacks) {
    this.callbacks = callbacks;
  }

  public start(initialSeconds = HINT_INTERVAL_SECONDS): void {
    this.stop();
    this.remainingSeconds = initialSeconds;
    this.running = true;
    this.paused = false;
    this.callbacks.onTick(this.remainingSeconds);
    this.intervalId = setInterval(() => this.tick(), 1000);
  }

  public reset(seconds = HINT_INTERVAL_SECONDS): void {
    this.remainingSeconds = seconds;
    if (this.running) {
      this.callbacks.onTick(this.remainingSeconds);
    }
  }

  public pause(): void {
    if (!this.running || this.paused) return;
    this.paused = true;
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  public resume(): void {
    if (!this.running || !this.paused) return;
    this.paused = false;
    this.intervalId = setInterval(() => this.tick(), 1000);
  }

  public stop(): void {
    this.running = false;
    this.paused = false;
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.remainingSeconds = HINT_INTERVAL_SECONDS;
  }

  public isRunning(): boolean {
    return this.running;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public getRemainingSeconds(): number {
    return this.remainingSeconds;
  }

  private tick(): void {
    if (!this.running || this.paused) return;
    this.remainingSeconds -= 1;
    if (this.remainingSeconds <= 0) {
      this.callbacks.onTick(0);
      this.callbacks.onTriggerHint();
      // Reset for the next 15-second interval
      this.remainingSeconds = HINT_INTERVAL_SECONDS;
      this.callbacks.onTick(this.remainingSeconds);
    } else {
      this.callbacks.onTick(this.remainingSeconds);
    }
  }
}
