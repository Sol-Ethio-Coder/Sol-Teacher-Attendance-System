/** Palette: chalkboard green (brand), warm "sol" gold (accent), green-tinted neutrals (ink) */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: { 50: '#eef7f2', 100: '#d5ece1', 200: '#aedac6', 300: '#7bc1a3', 400: '#48a380', 500: '#2b8664', 600: '#1f6b50', 700: '#1a5642', 800: '#174536', 900: '#12372c', 950: '#0b231b' },
        sol: { 50: '#fff8e6', 100: '#feecb8', 200: '#fddc82', 300: '#fbc94a', 400: '#f5b020', 500: '#e09510', 600: '#b9720b' },
        ink: { 50: '#f4f6f4', 100: '#e8ece9', 200: '#d3dbd6', 300: '#b2beb7', 400: '#8a998f', 500: '#657469', 600: '#4d5b52', 700: '#3a463f', 800: '#26302b', 900: '#18201c', 950: '#0e1411' },
      },
      fontFamily: {
        sans: ['"Avenir Next"', '"Segoe UI"', 'system-ui', '-apple-system', 'Roboto', 'sans-serif'],
        serif: ['ui-serif', 'Georgia', 'Cambria', '"Noto Serif"', '"Times New Roman"', 'serif'],
      },
      keyframes: {
        pop: { from: { opacity: 0, transform: 'translateY(8px) scale(.98)' }, to: { opacity: 1, transform: 'none' } },
        fade: { from: { opacity: 0 }, to: { opacity: 1 } },
        tick: { from: { 'stroke-dashoffset': 60 }, to: { 'stroke-dashoffset': 0 } },
      },
      animation: { pop: 'pop .18s ease-out', fade: 'fade .15s ease-out', tick: 'tick .6s .15s ease-out both' },
    },
  },
  plugins: [],
};
