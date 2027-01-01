import { readFileSync } from 'node:fs';
import path from 'node:path';
import { within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

const readPublic = (name: string) => readFileSync(path.resolve(__dirname, '../../public', name), 'utf8');
const ALLOWED_EMAILS = new Set(['privacy@wigg.app', 'support@wigg.app', 'no-reply@wigg.app']);

function page(name: string) {
  const { body } = new DOMParser().parseFromString(readPublic(name), 'text/html');
  return within(document.importNode(body, true));
}

function expectOnlyPublicAliases(html: string) {
  const emails = html.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) ?? [];
  for (const email of emails) expect(ALLOWED_EMAILS.has(email)).toBe(true);
  expect(html).not.toMatch(/\b\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}\b/);
}

describe('public App Store privacy and support pages', () => {
  it.each(['privacy.html', 'support.html'])('explains who can see individual answers on %s', name => {
    const disclosure = page(name).getByText(/individual answer/i);
    expect(disclosure).toHaveTextContent(/public/i);
    expect(disclosure).toHaveTextContent(/username/i);
    expect(disclosure).toHaveTextContent(/note/i);
  });

  it('identifies which services receive searches and requests for covers', () => {
    const privacy = page('privacy.html');
    expect(privacy.getByText(/directly to Open Library/i)).toHaveTextContent(/All.*Books/);
    expect(privacy.getByText(/IGDB.*TMDB.*through/i)).toHaveTextContent(/Supabase/);
    expect(privacy.getByText(/cover images/i)).toHaveTextContent(/IP address/i);
    expect(privacy.getByText(/request logs/i)).toHaveTextContent(/search terms/i);
  });

  it('explains optional website data, email handling and privacy choices', () => {
    const privacy = page('privacy.html');
    expect(privacy.getByText(/Sentry/)).toHaveTextContent(/website/i);
    expect(privacy.getByText(/ImprovMX/)).toHaveTextContent(/support.*privacy.*Gmail/i);
    expect(privacy.getByText(/withdraw consent/i)).toHaveTextContent(/privacy@wigg\.app/);
    expect(privacy.getByRole('link', { name: 'Support' })).toHaveAttribute('href', 'https://wigg.app/support.html');
  });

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
  });

  it('publishes a support page with the verified support alias and privacy link', () => {
    const html = readPublic('support.html');
    expect(html).toContain('<title>Support — WIGG</title>');
    expect(html).toContain('support@wigg.app');
    expect(html).toContain('href="https://wigg.app/privacy.html"');
    expect(html).toContain('privacy@wigg.app');
    expect(html).toMatch(/Delete account/);
    expectOnlyPublicAliases(html);
  });
});
