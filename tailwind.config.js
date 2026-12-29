/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brandNavy: '#26399A',
        brandOrange: '#E65100',
      },
    },
  },
  plugins: [],
};
