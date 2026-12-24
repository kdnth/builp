import {
  createTheme,
  defaultVariantColorsResolver,
  virtualColor,
  Modal,
} from '@mantine/core'

const UI_FONT = "'Familjen Grotesk', Arial, sans-serif"

/** Everything that isn't here is a CSS variable in index.css. */
export const theme = createTheme({
  fontFamily: UI_FONT,
  fontSizes: { xs: '14px', sm: '16px', md: '17px', lg: '19px', xl: '22px' },
  headings: {
    fontFamily: UI_FONT,
    fontWeight: '700',
    sizes: {
      h1: { fontSize: 'clamp(2rem, 7vw, 2.9rem)', lineHeight: '1' },
      h2: { fontSize: '1.75rem', lineHeight: '1.1' },
      h3: { fontSize: '1.45rem', lineHeight: '1.15' },
      h4: { fontSize: '1.2rem', lineHeight: '1.2' },
      h5: { fontSize: '1.1rem', lineHeight: '1.25' },
    },
  },
  black: '#1c0b2b',
  primaryColor: 'primary',
  primaryShade: { light: 9, dark: 4 },
  autoContrast: true,
  // Squared everywhere, whatever size a component asks for.
  radius: { xs: '2px', sm: '4px', md: '4px', lg: '4px', xl: '4px' },
  defaultRadius: 'md',
  variantColorResolver: (input) => {
    const colors = defaultVariantColorsResolver(input)
    // The main button is the shelf's color on a page, and lavender on the
    // shelf.
    if (
      input.variant === 'filled' &&
      (!input.color || input.color === 'primary')
    ) {
      return {
        ...colors,
        background: 'var(--action-bg)',
        hover: 'var(--action-hover)',
        color: 'var(--action-text)',
      }
    }
    return colors
  },
  components: {
    Modal: Modal.extend({
      defaultProps: { closeButtonProps: { 'aria-label': 'Close' } },
    }),
    // Color alone doesn't mark a link for everyone.
    Anchor: { defaultProps: { underline: 'always' } },
    // Mantine skips the colors above unless a button names its variant.
    Button: {
      defaultProps: { variant: 'filled' },
      styles: { root: { fontWeight: 700 } },
    },
    Radio: { defaultProps: { radius: '50%' } },
    Tooltip: { defaultProps: { color: 'dark.9' } },
  },
  colors: {
    dark: [
      '#ffffff',
      '#f3e6fc',
      '#dcc6ec',
      '#a98dc2',
      '#6f4d92',
      '#4a2869',
      '#3a1a56',
      '#2a1140',
      '#1c0b2b',
      '#14071f',
    ],
    gray: [
      '#f8f1fd',
      '#f3e6fc',
      '#e9daf4',
      '#dccbe8',
      '#c9b8d6',
      '#8d779f',
      '#67507b',
      '#55406a',
      '#3b2a4c',
      '#1c0b2b',
    ],
    red: [
      '#ffede9',
      '#ffd6cd',
      '#ffb3a3',
      '#ff9a85',
      '#ff8067',
      '#ff5b3a',
      '#eb4524',
      '#cc3315',
      '#b12105',
      '#9c1c04',
    ],
    yellow: [
      '#fff7df',
      '#ffedb8',
      '#ffe28f',
      '#ffd866',
      '#ffc933',
      '#edb614',
      '#cf9c0a',
      '#ad8004',
      '#7f5d00',
      '#664a00',
    ],
    green: [
      '#e6f8f0',
      '#cdf1e1',
      '#b5e9d2',
      '#a1e4c8',
      '#8fe0be',
      '#6fd0a9',
      '#4dbb90',
      '#2f9d74',
      '#1f7d5a',
      '#14603f',
    ],
    blue: [
      '#eaf6ff',
      '#d2ecff',
      '#b5e0ff',
      '#98d4ff',
      '#7cc8ff',
      '#55b2f5',
      '#2f97e3',
      '#057fd6',
      '#0463a8',
      '#034a7e',
    ],
    violetInk: [
      '#f8ebff',
      '#edd1fb',
      '#db9ef9',
      '#c968f9',
      '#b93df8',
      '#af25f8',
      '#ab1bf9',
      '#9611de',
      '#850bc6',
      '#7b00b9',
    ],
    lavender: [
      '#fbf0ff',
      '#f5e1ff',
      '#efd0ff',
      '#e9bbff',
      '#e1a5ff',
      '#d48afa',
      '#c46cf0',
      '#a744d6',
      '#7b00b9',
      '#54307a',
    ],
    primary: virtualColor({
      name: 'primary',
      light: 'violetInk',
      dark: 'lavender',
    }),
  },
})
