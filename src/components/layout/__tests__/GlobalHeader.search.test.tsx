import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import GlobalHeader from '../GlobalHeader';

vi.mock('@/contexts/HeaderContext', () => ({ useHeader: () => ({ config: { title: 'Dashboard' } }) }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/components/ThemeToggle', () => ({ default: () => null }));
vi.mock('@/components/notifications/NotificationBell', () => ({ default: () => null }));

function CurrentRoute() {
  const { pathname, search } = useLocation();
  return <output>{pathname}{search}</output>;
}

function setup() {
  render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <GlobalHeader />
      <CurrentRoute />
    </MemoryRouter>
  );
}

const openSearch = () => fireEvent.click(screen.getByRole('button', { name: 'Open site search' }));
const closeButton = () => screen.queryByRole('button', { name: 'Close site search' });
function mobileInput() {
  const form = closeButton()!.closest('form')!;
  return within(form).getByRole('textbox', { name: 'Search the WIGG catalog' });
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('keeps mobile search focused with its query when the viewport scrolls', () => {
  vi.useFakeTimers();
  setup();
  openSearch();
  act(() => { vi.advanceTimersByTime(200); });
  const input = mobileInput();
  fireEvent.change(input, { target: { value: 'Hades' } });
  fireEvent.scroll(window);
  expect(mobileInput()).toBe(input);
  expect(document.activeElement).toBe(input);
  expect((input as HTMLInputElement).value).toBe('Hades');
});

it('ignores blank submissions and closes after a valid game search', () => {
  setup();
  openSearch();
  const input = mobileInput();
  const form = input.closest('form')!;
  fireEvent.change(input, { target: { value: '   ' } });
  fireEvent.submit(form);
  expect(closeButton()).toBeTruthy();
  fireEvent.change(input, { target: { value: ' Elden Ring ' } });
  fireEvent.submit(form);
  expect(screen.getByText('/search?q=Elden%20Ring')).toBeTruthy();
  expect(closeButton()).toBeNull();
});

it('dismisses via close or an outside pointer, but stays open for an inside pointer', () => {
  setup();
  openSearch();
  fireEvent.pointerDown(mobileInput());
  fireEvent.click(closeButton()!);
  expect(closeButton()).toBeNull();
  openSearch();
  fireEvent.pointerDown(document.body);
  expect(closeButton()).toBeNull();
});

it('submits from the desktop field', () => {
  setup();
  const input = screen.getByRole('textbox', { name: 'Search the WIGG catalog' });
  fireEvent.change(input, { target: { value: 'Hades' } });
  fireEvent.submit(input.closest('form')!);
  expect(screen.getByText('/search?q=Hades')).toBeTruthy();
});
