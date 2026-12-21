// Front-end: colour helpers for readable text. Chakra's solid cyan and green (the 600 shades) are
// too light for white text: 3.7:1 and 3.3:1, under the 4.5:1 WCAG AA minimum for normal text. These
// props swap in the 700 shade (5.4:1 and 5.0:1) and keep the same hue, so buttons look the same family.
export type DeepColor = 'cyan' | 'green'

/** Props for a solid Button in `color` with white text that passes WCAG AA. */
export const deepSolid = (color: DeepColor) =>
  ({
    colorPalette: color,
    bg: `${color}.700`,
    color: 'white',
    _hover: { bg: `${color}.800` },
    _expanded: { bg: `${color}.800` },
  }) as const
