import colors from 'tailwindcss/colors';
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: { brand: colors.teal, cream: { 50: '#fbf9f3', 100: '#f5f1e6' } },
      fontFamily: {
        hanzi: ['"Kaiti SC"', 'KaiTi', '"Noto Serif SC"', '"Songti SC"', 'serif']
      }
    }
  },
  plugins: []
};
