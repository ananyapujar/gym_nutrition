/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        pearl: '#F8F9FA',
        'glass-surface': 'rgba(255, 255, 255, 0.8)',
        'electric-lime': '#84CC16',
        'cyber-cyan': '#0891B2',
        'plasma-violet': '#9333EA',
        'solar-amber': '#D97706',
        crimson: '#E11D48',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      boxShadow: {
        'neon-lime': '0 6px 22px rgba(132, 204, 22, 0.24)',
        'neon-cyan': '0 6px 22px rgba(8, 145, 178, 0.20)',
        'neon-violet': '0 6px 22px rgba(147, 51, 234, 0.20)',
        'neon-crimson': '0 6px 24px rgba(225, 29, 72, 0.22)',
      },
    },
  },
  plugins: [],
};
