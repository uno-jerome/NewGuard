/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'media',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        canvas: 'rgb(var(--bg-canvas-rgb) / <alpha-value>)',
        surface: 'rgb(var(--bg-surface-rgb) / <alpha-value>)',
        'muted-surface': 'rgb(var(--bg-muted-surface-rgb) / <alpha-value>)',
        authority: 'rgb(var(--ng-authority-rgb) / <alpha-value>)',
        'authority-muted': 'rgb(var(--ng-authority-muted-rgb) / <alpha-value>)',
        ink: {
          DEFAULT: 'rgb(var(--text-primary-rgb) / <alpha-value>)',
          secondary: 'rgb(var(--text-secondary-rgb) / <alpha-value>)',
          muted: 'rgb(var(--text-muted-rgb) / <alpha-value>)',
          inverse: 'rgb(var(--text-inverse-rgb) / <alpha-value>)',
        },
        hairline: {
          DEFAULT: 'rgb(var(--border-subtle-rgb) / <alpha-value>)',
          strong: 'rgb(var(--border-strong-rgb) / <alpha-value>)',
        },
        forensic: {
          DEFAULT: 'rgb(var(--ng-accent-rgb) / <alpha-value>)',
          hover: 'rgb(var(--ng-accent-hover-rgb) / <alpha-value>)',
          solid: 'rgb(var(--ng-btn-primary-bg-rgb) / <alpha-value>)',
          tint: 'rgb(var(--ng-accent-tint-rgb) / <alpha-value>)',
          bright: 'rgb(var(--ng-accent-bright-rgb) / <alpha-value>)',
        },
        status: {
          'verified-fg': 'rgb(var(--ng-verified-fg-rgb) / <alpha-value>)',
          'verified-bg': 'rgb(var(--ng-verified-bg-rgb) / <alpha-value>)',
          'verified-border': 'rgb(var(--ng-verified-border-rgb) / <alpha-value>)',
          'pending-fg': 'rgb(var(--ng-pending-fg-rgb) / <alpha-value>)',
          'pending-bg': 'rgb(var(--ng-pending-bg-rgb) / <alpha-value>)',
          'pending-border': 'rgb(var(--ng-pending-border-rgb) / <alpha-value>)',
          'active-fg': 'rgb(var(--ng-active-fg-rgb) / <alpha-value>)',
          'active-bg': 'rgb(var(--ng-active-bg-rgb) / <alpha-value>)',
          'active-border': 'rgb(var(--ng-active-border-rgb) / <alpha-value>)',
          'danger-fg': 'rgb(var(--ng-danger-fg-rgb) / <alpha-value>)',
          'danger-bg': 'rgb(var(--ng-danger-bg-rgb) / <alpha-value>)',
          'danger-border': 'rgb(var(--ng-danger-border-rgb) / <alpha-value>)',
          'neutral-fg': 'rgb(var(--ng-neutral-fg-rgb) / <alpha-value>)',
          'neutral-bg': 'rgb(var(--ng-neutral-bg-rgb) / <alpha-value>)',
          'neutral-border': 'rgb(var(--ng-neutral-border-rgb) / <alpha-value>)',
        },
      },
      borderRadius: {
        input: '4px',
        panel: '6px',
        modal: '8px',
      },
    },
  },
  plugins: [],
};
