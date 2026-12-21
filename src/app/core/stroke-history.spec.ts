import { StrokeHistory } from './stroke-history';

describe('StrokeHistory', () => {
  const three = (): StrokeHistory<string[]> => {
    const h = new StrokeHistory<string[]>([]);
    h.push(['a']);
    h.push(['a', 'b']);
    h.push(['a', 'b', 'c']);
    return h;
  };

  it('starts with nothing to undo or redo', () => {
    const h = new StrokeHistory<string[]>([]);
    expect(h.canUndo()).toBe(false);
    expect(h.canRedo()).toBe(false);
    expect(h.undo()).toBeUndefined();
    expect(h.redo()).toBeUndefined();
  });

  it('shows two strokes after three strokes, Undo twice and Redo once', () => {
    const h = three();
    h.undo();
    h.undo();
    expect(h.present).toEqual(['a']);
    h.redo();
    expect(h.present).toEqual(['a', 'b']);
    expect(h.canRedo()).toBe(true);
  });

  it('drops the redo stack when a new stroke is drawn', () => {
    const h = three();
    h.undo();
    h.push(['a', 'b', 'x']);
    expect(h.canRedo()).toBe(false);
    expect(h.present).toEqual(['a', 'b', 'x']);
  });

  it('treats Clear as an undoable step', () => {
    const h = three();
    h.push([]);
    expect(h.present).toEqual([]);
    expect(h.undo()).toEqual(['a', 'b', 'c']);
  });

  it('can undo all the way back to the empty pad, then redo', () => {
    const h = three();
    h.undo();
    h.undo();
    h.undo();
    expect(h.present).toEqual([]);
    expect(h.canUndo()).toBe(false);
    expect(h.canRedo()).toBe(true);
  });

  it('reset forgets the history', () => {
    const h = three();
    h.undo();
    h.reset(['z']);
    expect(h.present).toEqual(['z']);
    expect(h.canUndo()).toBe(false);
    expect(h.canRedo()).toBe(false);
  });
});
