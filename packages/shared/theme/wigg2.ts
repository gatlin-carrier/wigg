/**
 * WIGG 2.0 (Memphis × Zine) colors as plain values, for the phone app.
 * The website sets the same colors as CSS variables in the `.wigg2` block of
 * src/index.css; packages/shared/__tests__/wigg2Theme.test.ts keeps the two equal.
 */
export const wigg2Colors = {
  /** Cream lines, borders and body text on navy. */
  ink: 'rgb(247, 242, 232)',
  /** The navy ground, and text on yellow or cream. */
  navy: 'rgb(20, 22, 49)',
  /** Inputs on the navy ground. */
  field: 'rgb(27, 30, 64)',
  /** The one accent: offset shadows, the slider fill. */
  pink: 'rgb(255, 79, 163)',
  /** The main action and the highlighter. */
  yellow: 'rgb(255, 210, 63)',
} as const;

export type Wigg2Color = keyof typeof wigg2Colors;
