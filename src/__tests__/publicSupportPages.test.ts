import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const readPublic = (name: string) => readFileSync(path.resolve(__dirname, '../../public', name), 'utf8');
const ALLOWED_EMAILS = new Set(['privacy@wigg.app', 'support@wigg.app', 'no-reply@wigg.app']);

function expectOnlyPublicAliases(html: string) {
  const emails = html.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) ?? [];
  for (const email of emails) expect(ALLOWED_EMAILS.has(email)).toBe(true);
}

describe('public App Store privacy and support pages', () => {
  it('publishes a privacy policy with the verified privacy alias and deletion instructions', () => {
    const html = readPublic('privacy.html');
    expect(html).toContain('<title>Privacy Policy — WIGG</title>');
    expect(html).toContain('privacy@wigg.app');
    expect(html).toMatch(/Delete account/);
    expect(html).toMatch(/Profile/);
    expect(html).toContain('TMDB');
    expect(html).toContain('IGDB');
    expect(html).toContain('Open Library');
    expectOnlyPublicAliases(html);
    expect(html).not.toContain('gatlin.carrier@gmail.com');
    expect(html).not.toMatch(/606[ -]?669[ -]?3349/);
  });

  it('publishes a support page with the verified support alias and privacy link', () => {
    const html = readPublic('support.html');
    expect(html).toContain('<title>Support — WIGG</title>');
    expect(html).toContain('support@wigg.app');
    expect(html).toContain('href="https://wigg.app/privacy.html"');
    expect(html).toContain('privacy@wigg.app');
    expect(html).toMatch(/Delete account/);
    expectOnlyPublicAliases(html);
    expect(html).not.toContain('gatlin.carrier@gmail.com');
    expect(html).not.toMatch(/606[ -]?669[ -]?3349/);
  });
});
