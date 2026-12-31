import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// packages/shared is used by the website and the phone app, so its code may not
// reach into the website's src folder or use things only a browser has.
const root = join(__dirname, '..');

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : sourceFiles(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });

const forbidden: Array<[RegExp, string]> = [
  [/from\s+['"]@\//, "imports from the website's src folder (@/)"],
  [/\b(window|document|localStorage|sessionStorage)\./, 'uses a browser-only global'],
  [/import\.meta\.env/, "reads Vite's import.meta.env"],
  [/from\s+['"]react-dom/, 'imports react-dom'],
];

describe('packages/shared', () => {
  it('works on the web and on phones', () => {
    const problems = sourceFiles(root).flatMap((file) => {
      const text = readFileSync(file, 'utf8');
      return forbidden
        .filter(([pattern]) => pattern.test(text))
        .map(([, why]) => `${relative(root, file)} ${why}`);
    });

    expect(problems).toEqual([]);
  });
});
