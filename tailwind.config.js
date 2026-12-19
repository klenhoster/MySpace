/** @type {import('tailwindcss').Config} */
const c = (v) => `rgb(var(--${v}) / <alpha-value>)`
module.exports = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: { bg: c('bg'), surface: c('surface'), surface2: c('surface2'), line: c('line'), ink: c('ink'), muted: c('muted'), accent: c('accent'), danger: c('danger'), success: c('success'), warn: c('warn') },
      fontFamily: { sans: ['-apple-system', 'BlinkMacSystemFont', '"Segoe UI Variable Text"', '"Segoe UI"', 'Inter', 'Roboto', 'sans-serif'], mono: ['"Cascadia Code"', 'Consolas', 'Menlo', 'monospace'] },
      boxShadow: { card: '0 1px 2px rgb(0 0 0 / 0.04), 0 4px 16px rgb(0 0 0 / 0.04)', pop: '0 10px 40px rgb(0 0 0 / 0.18)' },
      borderRadius: { xl2: '1.125rem' },
    },
  },
  plugins: [],
}
