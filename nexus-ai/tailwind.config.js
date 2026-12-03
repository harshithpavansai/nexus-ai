export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: { navy: { 900: '#0B1437', 800: '#111C4A', 700: '#1B2A63' } },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
      boxShadow: { card: '0 1px 3px rgba(16,24,40,.06), 0 1px 2px rgba(16,24,40,.04)' },
    },
  },
  plugins: [],
}
