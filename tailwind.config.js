/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brandNavy: '#1C245C',
        brandOrange: '#F37E22',
      },
    },
  },
  plugins: [],
};
