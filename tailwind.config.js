/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        sage: {
          50: '#f4f8f5',
          100: '#e7efe8',
          200: '#d0dfd2',
          300: '#adc6b1',
          400: '#81a688',
          500: '#5d8666',
          600: '#486c51',
          700: '#3a5641',
          800: '#304636',
          900: '#27392c',
        },
        clinicblue: {
          50: '#f0f5fa',
          100: '#dce7f3',
          200: '#bed2e7',
          300: '#91b3d6',
          400: '#5f8dbe',
          500: '#3e6fa3',
          600: '#2d5584',
          700: '#24446b',
          800: '#1b3656',
          900: '#16324f',
          950: '#0e2034',
        },
        warm: {
          50: '#fcfbf8',
          100: '#f6f4ee',
          200: '#ece8dd',
          300: '#ded7c6',
          400: '#c8bea7',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 1px 3px rgba(22, 50, 79, 0.06), 0 1px 2px rgba(22, 50, 79, 0.04)',
        card: '0 4px 16px -4px rgba(22, 50, 79, 0.08), 0 1px 3px rgba(22, 50, 79, 0.04)',
      },
    },
  },
  plugins: [],
};
