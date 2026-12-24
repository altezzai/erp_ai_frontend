/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#635BDB',
          50: '#F1F0FE',
          100: '#E2E0FC',
          500: '#635BDB',
          600: '#5148C8',
          700: '#4239B0',
        },
        secondary: {
          DEFAULT: '#3985E8',
          50: '#EEF6FE',
          500: '#3985E8',
          600: '#2772D6',
        },
        accent: {
          DEFAULT: '#14B8A6',
          50: '#ECFDFB',
          500: '#14B8A6',
          600: '#0D9488',
        },
        success: '#16A34A',
        warning: '#F59E0B',
        danger: '#EF4444',
        surface: '#F7F8FC',
        ink: {
          DEFAULT: '#20243A',
          muted: '#788096',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
      },
      borderRadius: {
        card: '12px',
      },
      boxShadow: {
        card: '0 1px 3px rgba(32, 36, 58, 0.05), 0 1px 2px rgba(32, 36, 58, 0.03)',
        soft: '0 4px 16px rgba(32, 36, 58, 0.06)',
      },
    },
  },
  plugins: [],
};
