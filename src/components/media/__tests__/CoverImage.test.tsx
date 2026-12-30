import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { CoverImage } from '../CoverImage';

const BROKEN = 'https://covers.example/broken.jpg';
const WORKING = 'https://covers.example/working.jpg';

describe('CoverImage', () => {
  it('shows the cover while nothing has failed', () => {
    render(<CoverImage src={WORKING} alt="Test Podcast" className="w-12 h-16" />);

    const cover = screen.getByRole('img', { name: 'Test Podcast' });
    expect(cover.tagName).toBe('IMG');
    expect(cover).toHaveAttribute('src', WORKING);
    expect(cover).toHaveClass('w-12', 'h-16');
  });

  it('swaps a cover that fails for a placeholder with the same name and size', () => {
    const { container } = render(<CoverImage src={BROKEN} alt="Test Podcast" className="w-12 h-16" />);

    fireEvent.error(screen.getByRole('img', { name: 'Test Podcast' }));

    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByRole('img', { name: 'Test Podcast' })).toHaveClass('w-12', 'h-16');
  });

  it('tries again when it is given another cover', () => {
    const { rerender } = render(<CoverImage src={BROKEN} alt="Test Podcast" />);
    fireEvent.error(screen.getByRole('img', { name: 'Test Podcast' }));

    rerender(<CoverImage src={WORKING} alt="Test Podcast" />);

    expect(screen.getByRole('img', { name: 'Test Podcast' })).toHaveAttribute('src', WORKING);
  });

  it('only opens a cover that loaded', () => {
    const onClick = vi.fn();
    render(<CoverImage src={BROKEN} alt="Test Podcast" onClick={onClick} />);

    fireEvent.click(screen.getByRole('img', { name: 'Test Podcast' }));
    expect(onClick).toHaveBeenCalledTimes(1);

    fireEvent.error(screen.getByRole('img', { name: 'Test Podcast' }));
    fireEvent.click(screen.getByRole('img', { name: 'Test Podcast' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['http://covers.example/a.png', 'https://covers.example/a.png'],
    ['HTTP://covers.example/a.png', 'https://covers.example/a.png'],
    ['https://covers.example/a.png?from=http://b.example', 'https://covers.example/a.png?from=http://b.example'],
    ['/covers/a.png', '/covers/a.png'],
  ])('loads %s as %s', (src, expected) => {
    render(<CoverImage src={src} alt="Test Podcast" />);

    expect(screen.getByRole('img', { name: 'Test Podcast' })).toHaveAttribute('src', expected);
  });

  it('still shows the placeholder when an http cover has no https version', () => {
    const { container } = render(<CoverImage src="http://covers.example/a.png" alt="Test Podcast" />);

    fireEvent.error(screen.getByRole('img', { name: 'Test Podcast' }));

    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByRole('img', { name: 'Test Podcast' })).toBeInTheDocument();
  });

  it.each([undefined, null, ''])('shows the placeholder when the cover is %o', (src) => {
    const { container } = render(<CoverImage src={src} alt="Test Podcast" className="w-12 h-16" />);

    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByRole('img', { name: 'Test Podcast' })).toHaveClass('w-12', 'h-16');
  });
});
