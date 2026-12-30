import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AffectGrid } from '../AffectGrid';

describe('AffectGrid', () => {
  afterEach(cleanup);

  it('reports a drag once, with where it ended', () => {
    const onCommit = vi.fn();
    render(<AffectGrid size={200} onCommit={onCommit} />);
    const grid = screen.getByRole('application');
    // jsdom has no layout or pointer capture
    grid.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 200 }) as DOMRect;
    Object.assign(grid, { setPointerCapture: vi.fn(), releasePointerCapture: vi.fn(), hasPointerCapture: () => true });
    const at = (type: string, x: number) =>
      fireEvent(grid, new MouseEvent(type, { bubbles: true, clientX: x, clientY: 100 }));

    at('pointerdown', 20);
    at('pointermove', 100);
    at('pointermove', 180);
    at('pointerup', 180);

    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith(expect.objectContaining({ quality: 0.9 }));
  });
});
