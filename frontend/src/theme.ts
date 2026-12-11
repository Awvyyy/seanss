import { Badge, Button, Card, createTheme, Input, Menu, Modal, Paper, rem, SegmentedControl, Table, Tabs } from '@mantine/core'
import type { CSSVariablesResolver, MantineColorsTuple } from '@mantine/core'

// cool near-black neutrals. index 7 is the page, 6 cards/inputs, 5 hover, 4 borders
// 3 is placeholders and faint labels, kept at 4.5:1 even on the hover shade
const dark: MantineColorsTuple = [
  '#ededf2', '#c6c6cf', '#a2a2ae', '#8e8e9a', '#34343e', '#26262e', '#1a1a20', '#0e0e12', '#0a0a0d', '#060608',
]

const red: MantineColorsTuple = [
  '#ffe8ea', '#ffcfd3', '#fb9ca4', '#f66874', '#f23d4b', '#ef2233', '#e2232f', '#c81a26', '#b3121f', '#9c0516',
]

const gold: MantineColorsTuple = [
  '#fdf6e5', '#f8ebc9', '#f0d690', '#e8c058', '#e2ad34', '#dea21f', '#d9a73e', '#c08a12', '#ab7a0a', '#946800',
]

export const theme = createTheme({
  colors: { dark, red, gold },
  primaryColor: 'red',
  primaryShade: 6,
  black: '#060608',
  white: '#ffffff',
  defaultRadius: 'md',
  cursorType: 'pointer',
  fontFamily: '"Onest Variable", system-ui, -apple-system, "Segoe UI", sans-serif',
  fontFamilyMonospace: 'ui-monospace, "Cascadia Mono", Consolas, monospace',
  headings: {
    fontFamily: '"Onest Variable", system-ui, sans-serif',
    fontWeight: '760',
    sizes: {
      h1: { fontSize: '2.5rem', lineHeight: '1.1' },
      h2: { fontSize: '1.75rem', lineHeight: '1.2' },
      h3: { fontSize: '1.25rem', lineHeight: '1.3' },
      h4: { fontSize: '1.0625rem', lineHeight: '1.35' },
    },
  },
  components: {
    Button: Button.extend({ defaultProps: { fw: 650 } }),
    Card: Card.extend({ defaultProps: { bg: 'dark.6', radius: 'lg' } }),
    Paper: Paper.extend({ defaultProps: { bg: 'dark.6' } }),
    Badge: Badge.extend({
      defaultProps: { radius: 'sm' },
      // mantine's xs/sm badges come out at 9-10px, nobody can read that. 11px is the floor
      vars: (_theme, props) => {
        if (props.size === 'xs') return { root: { '--badge-fz': rem(11), '--badge-height': rem(18), '--badge-padding-x': rem(6) } }
        if (props.size === 'sm') return { root: { '--badge-fz': rem(11), '--badge-height': rem(20) } }
        return { root: {} }
      },
    }),
    Input: Input.extend({ defaultProps: { radius: 'md' } }),
    Menu: Menu.extend({ defaultProps: { radius: 'md', shadow: 'lg' } }),
    Modal: Modal.extend({ defaultProps: { radius: 'lg', centered: true, overlayProps: { backgroundOpacity: 0.7 } } }),
    SegmentedControl: SegmentedControl.extend({ defaultProps: { radius: 'md' } }),
    Table: Table.extend({ defaultProps: { highlightOnHoverColor: 'dark.5', stripedColor: 'dark.6' } }),
    Tabs: Tabs.extend({ defaultProps: { color: 'red' } }),
  },
})

// mantine paints form errors with red.8 on dark, thats 2.5:1 and basically invisible. red.3 clears 5:1
export const cssVariables: CSSVariablesResolver = (t) => ({
  variables: {},
  light: {},
  dark: { '--mantine-color-error': t.colors.red[3] },
})
