import { describe, expect, it } from 'vitest';
import { ESLint } from 'eslint';
import { WIGG2_FILES } from '../../../../eslint/wigg2-design-tokens.js';

const eslint = new ESLint({ cwd: process.cwd() });

async function tokenErrors(code: string, filePath = 'src/components/wigg2/Sample.tsx') {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.filter(message => message.ruleId === 'no-restricted-syntax').map(message => message.message);
}

describe('2.0 design token lint check', () => {
  it.each([
    ['a hex color in a class', '<div className="bg-[#141631]" />'],
    ['a bare hex color', '<stop stopColor="#FF4FA3" />'],
    ['an arbitrary CSS variable color', '<div className="border-[var(--wz-ink)]" />'],
    ['an arbitrary rgba color', '<div className="shadow-[0_1px_0_rgba(255,255,255,0.1)]" />'],
    ["one of Tailwind's own palette colors", '<div className="text-slate-400 hover:bg-white" />'],
    ['a palette color inside a template', 'const c = `p-2 ${x} bg-purple-600`;'],
  ])('rejects %s', async (_label, code) => {
    expect(await tokenErrors(`export const A = () => ${code.startsWith('const') ? 'null; ' + code : code};`)).toHaveLength(1);
  });

  it('accepts theme tokens and layout values', async () => {
    expect(
      await tokenErrors(
        'export const A = () => <div className="bg-wz-yellow text-wz-navy border-wz-ink/15 shadow-pop text-muted-foreground min-h-[3.5rem]" />;',
      ),
    ).toEqual([]);
  });

  it('leaves screens outside 2.0 alone', async () => {
    expect(await tokenErrors('export const A = () => <div className="bg-[#141631]" />;', 'src/pages/Dashboard.tsx')).toEqual([]);
  });

  it('finds no one-off colors in the 2.0 screens and components', async () => {
    const results = await eslint.lintFiles(WIGG2_FILES);
    const problems = results.flatMap(result =>
      result.messages
        .filter(message => message.ruleId === 'no-restricted-syntax')
        .map(message => `${result.filePath.replace(process.cwd() + '/', '')}:${message.line} ${message.message}`),
    );
    expect(results.length).toBeGreaterThanOrEqual(5);
    expect(problems).toEqual([]);
  }, 60_000);
});
