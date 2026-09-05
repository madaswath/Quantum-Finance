/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        background: 'var(--background)',
        foreground: 'var(--foreground)',
        card: 'var(--card)',
        border: 'var(--border)',
        primary: 'var(--pf-primary)',
        primaryMuted: 'var(--pf-primary-muted)',
        primaryForeground: 'var(--pf-primary-foreground)',
        cyanAccent: 'var(--pf-primary)',
        emeraldAccent: '#10b981',
        purpleAccent: '#d946ef',
      },
      borderRadius: {
        '2xl': '1.25rem',
        '3xl': '1.5rem',
      },
    },
  },
  plugins: [],
}
