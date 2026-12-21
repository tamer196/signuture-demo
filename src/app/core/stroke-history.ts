import { computed, signal } from '@angular/core';

/**
 * Undo/redo for the pad (System Design §7). Every entry is a full snapshot of the strokes, so
 * "Clear" is just another snapshot (the empty one) and Undo after Clear restores the drawing.
 * Snapshots are treated as immutable: callers push new arrays, never mutate old ones.
 */
export class StrokeHistory<T> {
  private readonly past = signal<readonly T[]>([]);
  private readonly future = signal<readonly T[]>([]);
  private readonly _present: ReturnType<typeof signal<T>>;

  readonly canUndo = computed(() => this.past().length > 0);
  readonly canRedo = computed(() => this.future().length > 0);

  constructor(initial: T) {
    this._present = signal(initial);
  }

  get present(): T {
    return this._present();
  }

  /** Records a new state. Anything that could be redone is dropped. */
  push(next: T): void {
    this.past.update((list) => [...list, this._present()]);
    this._present.set(next);
    this.future.set([]);
  }

  /** Steps back and returns the state to show, or undefined when there is nothing to undo. */
  undo(): T | undefined {
    const list = this.past();
    if (list.length === 0) {
      return undefined;
    }
    const previous = list[list.length - 1];
    this.past.set(list.slice(0, -1));
    this.future.update((f) => [this._present(), ...f]);
    this._present.set(previous);
    return previous;
  }

  /** Steps forward and returns the state to show, or undefined when there is nothing to redo. */
  redo(): T | undefined {
    const list = this.future();
    if (list.length === 0) {
      return undefined;
    }
    const next = list[0];
    this.future.set(list.slice(1));
    this.past.update((p) => [...p, this._present()]);
    this._present.set(next);
    return next;
  }

  /** Starts over from `value` with no history (used when the pad is reset). */
  reset(value: T): void {
    this.past.set([]);
    this.future.set([]);
    this._present.set(value);
  }
}
