/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        brand: {
          950: '#08203c',
          900: '#0d2b4e',
          800: '#143a66',
          700: '#1b4b80',
          600: '#2361a0',
          100: '#dbe8f5',
          50: '#f4f8fc',
        },
        accent: {
          700: '#0f7d4c',
          600: '#159a5f',
          500: '#21b573',
          100: '#d3f5e3',
          50: '#ecfdf3',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(16,24,40,.05), 0 1px 3px rgba(16,24,40,.08)',
        lift: '0 10px 30px -12px rgba(13,43,78,.35)',
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-in': 'fade-in .25s ease-out both',
      },
    },
  },
  plugins: [],
};
