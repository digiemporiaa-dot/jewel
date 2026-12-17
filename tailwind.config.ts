import type { Config } from 'tailwindcss';

/**
 * Design tokens are the single source of truth in app/globals.css (CSS variables).
 * Tailwind maps to their `-rgb` channel twins so opacity modifiers work, and the
 * palette stays centralized and themable per-brand (white-label requirement).
 */
const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        paper: 'rgb(var(--paper-rgb) / <alpha-value>)',
        'paper-2': 'rgb(var(--paper-2-rgb) / <alpha-value>)',
        ink: 'rgb(var(--ink-rgb) / <alpha-value>)',
        'ink-soft': 'rgb(var(--ink-soft-rgb) / <alpha-value>)',
        velvet: 'rgb(var(--velvet-rgb) / <alpha-value>)',
        'velvet-2': 'rgb(var(--velvet-2-rgb) / <alpha-value>)',
        line: 'rgb(var(--line-rgb) / <alpha-value>)',
        'line-strong': 'rgb(var(--line-strong-rgb) / <alpha-value>)',
        brass: 'rgb(var(--brass-rgb) / <alpha-value>)',
      },
      fontFamily: {
        heading: ['var(--font-heading)', 'Playfair Display', 'Georgia', 'serif'],
        body: ['var(--font-body)', 'Montserrat', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        // Prototype rule: border radius maximum 2px.
        none: '0px',
        sm: '2px',
        DEFAULT: '2px',
        md: '2px',
        lg: '2px',
      },
      maxWidth: {
        shell: '1440px',
      },
      letterSpacing: {
        luxe: '0.18em',
      },
    },
  },
  plugins: [],
};

export default config;
