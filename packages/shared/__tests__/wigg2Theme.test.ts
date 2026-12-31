import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { wigg2Colors } from '../theme/wigg2';

const css = readFileSync(join(__dirname, '../../../src/index.css'), 'utf8');

describe('wigg2Colors', () => {
  it.each(Object.entries(wigg2Colors))('%s matches the website', (name, value) => {
    const match = css.match(new RegExp(`--wz-${name}:\\s*(\\d+)\\s+(\\d+)\\s+(\\d+);`));
    expect(match, `--wz-${name} in src/index.css`).not.toBeNull();
    const [, r, g, b] = match!;
    expect(value).toBe(`rgb(${r}, ${g}, ${b})`);
  });
});
