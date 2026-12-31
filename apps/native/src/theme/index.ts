import { wigg2Colors } from '@shared/theme/wigg2';

export const colors = wigg2Colors;

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

/** The 2.0 look's small, sharp offset shadow, as a border on the bottom and right. */
export const popShadow = {
  borderColor: colors.pink,
  borderRightWidth: 3,
  borderBottomWidth: 3,
} as const;
