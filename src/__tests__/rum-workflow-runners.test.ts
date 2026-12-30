import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('Playwright RUM workflow runners', () => {
  it.each([
    'rum-crawl-dynamic.yml',
    'rum-crawl-mobile.yml',
  ])('uses a runner supported by the repository Playwright version in %s', (file) => {
    const workflow = readFileSync(join(process.cwd(), '.github', 'workflows', file), 'utf8');

    expect(workflow).toContain('runs-on: ubuntu-24.04');
    expect(workflow).not.toContain('runs-on: ubuntu-latest');
  });
});
