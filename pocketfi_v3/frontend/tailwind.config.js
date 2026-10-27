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
        serif: ['"Source Serif 4"', 'Georgia', 'Times New Roman', 'serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      colors: {
        // ── Page / Surface ─────────────────────────────────────────────
        page: 'var(--pf-page)',
        background: 'var(--pf-page)',
        foreground: 'var(--pf-text)',
        surface: {
          DEFAULT: 'var(--pf-surface)',
          muted: 'var(--pf-surface-muted)',
          elevated: 'var(--pf-surface-elevated)',
          brand: 'var(--pf-surface-brand)',
        },
        border: {
          DEFAULT: 'var(--pf-border)',
          subtle: 'var(--pf-border-subtle)',
          strong: 'var(--pf-border-strong)',
        },

        // ── Brand ──────────────────────────────────────────────────────
        brand: {
          DEFAULT: 'var(--pf-brand)',
          50: 'var(--pf-brand-50)',
          100: 'var(--pf-brand-100)',
          200: 'var(--pf-brand-200)',
          300: 'var(--pf-brand-300)',
          400: 'var(--pf-brand-400)',
          500: 'var(--pf-brand-500)',
          600: 'var(--pf-brand-600)',
          700: 'var(--pf-brand-700)',
          800: 'var(--pf-brand-800)',
          900: 'var(--pf-brand-900)',
          hover: 'var(--pf-brand-hover)',
          active: 'var(--pf-brand-active)',
          foreground: 'var(--pf-brand-fg)',
          muted: 'var(--pf-brand-bg)',
          border: 'var(--pf-brand-border)',
        },

        // ── Application states ─────────────────────────────────────────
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
        investment: {
          DEFAULT: 'var(--pf-investment)',
          foreground: 'var(--pf-investment-fg)',
          muted: 'var(--pf-investment-bg)',
          border: 'var(--pf-investment-border)',
        },
        ai: {
          DEFAULT: 'var(--pf-ai)',
          foreground: 'var(--pf-ai-fg)',
          muted: 'var(--pf-ai-bg)',
          surface: 'var(--pf-ai-surface)',
          border: 'var(--pf-ai-border)',
          muted2: 'var(--pf-ai-muted)',
        },

        // ── Financial semantics ────────────────────────────────────────
        // income  = money received  (distinct from success = app state)
        // expense = money spent     (distinct from danger  = app state)
        income: {
          DEFAULT: 'var(--pf-income)',
          foreground: 'var(--pf-income-fg)',
          muted: 'var(--pf-income-bg)',
          border: 'var(--pf-income-border)',
        },
        expense: {
          DEFAULT: 'var(--pf-expense)',
          foreground: 'var(--pf-expense-fg)',
          muted: 'var(--pf-expense-bg)',
          border: 'var(--pf-expense-border)',
        },

        // ── Disabled ───────────────────────────────────────────────────
        disabled: {
          DEFAULT: 'var(--pf-disabled-fg)',
          bg: 'var(--pf-disabled-bg)',
          border: 'var(--pf-disabled-border)',
        },

        // ── Controls ───────────────────────────────────────────────────
        control: {
          bg: 'var(--pf-control-bg)',
          border: 'var(--pf-control-border)',
          hover: 'var(--pf-control-hover-bg)',
          activeBg: 'var(--pf-control-active-bg)',
          activeBorder: 'var(--pf-control-active-border)',
          activeFg: 'var(--pf-control-active-fg)',
          focus: 'var(--pf-control-focus)',
          focusRing: 'var(--pf-control-focus-ring)',
          disabledBg: 'var(--pf-control-disabled-bg)',
          disabledFg: 'var(--pf-control-disabled-fg)',
          disabledBorder: 'var(--pf-control-disabled-border)',
        },

        // ── Charts — separate palette, NEVER for UI text ───────────────
        chart: {
          primary: 'var(--pf-chart-primary)',
          secondary: 'var(--pf-chart-secondary)',
          tertiary: 'var(--pf-chart-tertiary)',
          income: 'var(--pf-chart-income)',
          expense: 'var(--pf-chart-expense)',
          warning: 'var(--pf-chart-warning)',
          ai: 'var(--pf-chart-ai)',
          neutral: 'var(--pf-chart-neutral)',
          investment: 'var(--pf-chart-investment)',
          transfer: 'var(--pf-chart-transfer)',
          grid: 'var(--pf-chart-grid)',
          axis: 'var(--pf-chart-axis)',
        },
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
