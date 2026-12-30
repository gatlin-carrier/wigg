import { afterEach, describe, expect, it } from 'vitest';
import {
  PENDING_RETURN_KEY,
  buildSignInPath,
  readReturnState,
  safeReturnPath,
  savePendingReturn,
  takePendingReturn,
} from '../authReturn';

afterEach(() => sessionStorage.clear());

describe('safeReturnPath', () => {
  it('keeps paths inside WIGG', () => {
    expect(safeReturnPath('/add-wigg')).toBe('/add-wigg');
    expect(safeReturnPath('/search?q=dune')).toBe('/search?q=dune');
  });

  it('refuses other sites, odd values and the sign-in page itself', () => {
    for (const value of ['https://evil.example', '//evil.example', '/\\evil.example', 'add-wigg', '', null, 42, '/auth', '/auth?x=1']) {
      expect(safeReturnPath(value)).toBeNull();
    }
  });
});

it('builds the sign-in address with a message and a safe return path', () => {
  expect(buildSignInPath('/add-wigg', 'Sign in to rate this title.')).toBe(
    '/auth?message=Sign+in+to+rate+this+title.&returnTo=%2Fadd-wigg',
  );
  expect(buildSignInPath('https://evil.example')).toBe('/auth');
});

it('reads the saved page state from router state', () => {
  expect(readReturnState({ returnState: { media: { title: 'Dune' } } })).toEqual({ media: { title: 'Dune' } });
  expect(readReturnState(null)).toBeUndefined();
  expect(readReturnState({ other: 1 })).toBeUndefined();
});

describe('pending return for OAuth', () => {
  it('hands back the saved page once, then forgets it', () => {
    savePendingReturn({ path: '/add-wigg', state: { media: { title: 'Dune' } } }, 1000);
    expect(takePendingReturn(2000)).toEqual({ path: '/add-wigg', state: { media: { title: 'Dune' } } });
    expect(takePendingReturn(2000)).toBeNull();
  });

  it('ignores a return saved too long ago', () => {
    savePendingReturn({ path: '/profile' }, 0);
    expect(takePendingReturn(11 * 60 * 1000)).toBeNull();
  });

  it('ignores a stored path that points off the site', () => {
    sessionStorage.setItem(PENDING_RETURN_KEY, JSON.stringify({ path: '//evil.example', savedAt: Date.now() }));
    expect(takePendingReturn()).toBeNull();
  });
});
