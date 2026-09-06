/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      colors: {
        background: 'var(--pf-page)',
        foreground: 'var(--pf-text)',
        brand: {
          DEFAULT: 'var(--pf-brand)',
          foreground: 'var(--pf-brand-fg)',
          muted: 'var(--pf-brand-bg)',
          border: 'var(--pf-brand-border)',
          hover: 'var(--pf-brand-hover)',
        },
        success: {
          DEFAULT: 'var(--pf-success)',
          foreground: 'var(--pf-success-fg)',
          muted: 'var(--pf-success-bg)',
          border: 'var(--pf-success-border)',
        },
        danger: {
          DEFAULT: 'var(--pf-danger)',
          foreground: 'var(--pf-danger-fg)',
          muted: 'var(--pf-danger-bg)',
          border: 'var(--pf-danger-border)',
        },
        warning: {
          DEFAULT: 'var(--pf-warning)',
          foreground: 'var(--pf-warning-fg)',
          muted: 'var(--pf-warning-bg)',
          border: 'var(--pf-warning-border)',
        },
        info: {
          DEFAULT: 'var(--pf-info)',
          foreground: 'var(--pf-info-fg)',
          muted: 'var(--pf-info-bg)',
          border: 'var(--pf-info-border)',
        },
        ai: {
          DEFAULT: 'var(--pf-ai)',
          foreground: 'var(--pf-ai-fg)',
          muted: 'var(--pf-ai-bg)',
          surface: 'var(--pf-ai-surface)',
          border: 'var(--pf-ai-border)',
        },
        investment: {
          DEFAULT: 'var(--pf-investment)',
          foreground: 'var(--pf-investment-fg)',
          muted: 'var(--pf-investment-bg)',
          border: 'var(--pf-investment-border)',
        },
        surface: {
          DEFAULT: 'var(--pf-surface)',
          muted: 'var(--pf-surface-muted)',
          elevated: 'var(--pf-surface-elevated)',
        },
        border: {
          DEFAULT: 'var(--pf-border)',
          subtle: 'var(--pf-border-subtle)',
          strong: 'var(--pf-border-strong)',
        },
        /* Back-compat aliases — prefer brand/success/danger */
        primary: 'var(--pf-brand)',
        primaryMuted: 'var(--pf-brand-bg)',
        primaryForeground: 'var(--pf-brand-fg)',
        cyanAccent: 'var(--pf-brand)',
      },
      borderRadius: {
        '2xl': '1.25rem',
        '3xl': '1.5rem',
      },
      boxShadow: {
        card: 'var(--pf-shadow-card)',
        elevated: 'var(--pf-shadow-elevated)',
        modal: 'var(--pf-shadow-modal)',
      },
    },
  },
  plugins: [],
}
