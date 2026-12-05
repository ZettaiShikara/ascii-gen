import { cloneAsciiState } from './storage';
import type { AsciiState } from './types';

export class StateHistoryManager {
  private past: AsciiState[] = [];
  private future: AsciiState[] = [];
  private current: AsciiState;
  private readonly maxSteps: number;

  constructor(initial: AsciiState, maxSteps = 50) {
    this.current = cloneAsciiState(initial);
    this.maxSteps = maxSteps;
  }

  public push(next: AsciiState): boolean {
    const nextSnap = cloneAsciiState(next);
    if (JSON.stringify(this.current) === JSON.stringify(nextSnap)) {
      return false;
    }
    this.past.push(this.current);
    if (this.past.length > this.maxSteps) {
      this.past.shift();
    }
    this.current = nextSnap;
    this.future = [];
    return true;
  }

  public undo(): AsciiState | null {
    const prev = this.past.pop();
    if (!prev) return null;
    this.future.push(this.current);
    this.current = cloneAsciiState(prev);
    return cloneAsciiState(this.current);
  }

  public undoWithCurrentState(currentState: AsciiState): AsciiState | null {
    this.push(currentState);
    return this.undo();
  }

  public redo(): AsciiState | null {
    const next = this.future.pop();
    if (!next) return null;
    this.past.push(this.current);
    this.current = cloneAsciiState(next);
    return cloneAsciiState(this.current);
  }

  public redoWithCurrentState(currentState: AsciiState): AsciiState | null {
    this.push(currentState);
    return this.redo();
  }

  public canUndo(): boolean {
    return this.past.length > 0;
  }

  public canRedo(): boolean {
    return this.future.length > 0;
  }
}
