// WIGG 2.0 design tokens: the 2.0 screens take every color from the theme
// (tailwind.config.ts and the .wigg2 block in src/index.css), never a one-off.

/** The files held to the 2.0 design tokens. Add a 2.0 screen here when it is made. */
export const WIGG2_FILES = [
  "src/components/wigg2/**/*.tsx",
  "src/pages/home/HomeV2.tsx",
  "src/pages/search/SearchResultsV2.tsx",
  "src/pages/media/GameDetailsV2.tsx",
  "src/pages/media/MediaDetailsV2.tsx",
  "src/pages/media/ClickAnswer.tsx",
  "src/pages/add-wigg/RatingFlowV2.tsx",
  "src/pages/feed/FeedV2.tsx",
  "src/pages/feed/AnswerCard.tsx",
  "src/pages/profile/ProfileV2.tsx",
  "src/pages/auth/AuthV2.tsx",
];

const PALETTE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black";
const UTILITIES =
  "bg|text|border|ring|ring-offset|from|via|to|fill|stroke|accent|shadow|outline|decoration|placeholder|caret|divide";

// One pattern so each string reports once.
const ONE_OFF = [
  "#[0-9a-fA-F]{3,8}(?![0-9a-zA-Z_-])", // a hex color
  "-\\[(?:#|rgba?\\(|hsla?\\(|var\\()", // an arbitrary color value like bg-[#fff] or border-[var(--x)]
  `(?:^|[\\s:"'\`])(?:${UTILITIES})-(?:${PALETTE})(?:-\\d{2,3})?(?:\\x2F\\d+)?(?![\\w-])`, // Tailwind's own palette
  "rgba?\\(\\s*\\d", // a raw rgb() color
].join("|");

const MESSAGE =
  "Use a 2.0 theme token (bg-wz-yellow, text-wz-navy, border-wz-ink, shadow-pop, text-muted-foreground…) or a component in src/components/wigg2, not a one-off color.";

export const wigg2DesignTokens = {
  files: WIGG2_FILES,
  ignores: ["**/__tests__/**", "**/*.test.tsx"],
  rules: {
    "no-restricted-syntax": [
      "error",
      { selector: `Literal[value=/${ONE_OFF}/]`, message: MESSAGE },
      { selector: `TemplateElement[value.raw=/${ONE_OFF}/]`, message: MESSAGE },
    ],
  },
};
