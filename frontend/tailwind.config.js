/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}', './public/index.html'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          50:  '#f0f9f4',
          100: '#dcf5e7',
          200: '#bbe9cf',
          300: '#86d5aa',
          400: '#4cb87e',
          500: '#2a9d60',
          600: '#1c804c',
          700: '#19683f',
          800: '#175334',
          900: '#14432c',
        },
      },
      fontFamily: {
        sans: ['Space Grotesk', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      boxShadow: {
        'sm-green':  '0 2px 8px rgba(22,163,74,0.15)',
        'md-green':  '0 4px 20px rgba(22,163,74,0.25)',
        'lg-green':  '0 8px 32px rgba(22,163,74,0.30)',
        'xl-green':  '0 16px 48px rgba(22,163,74,0.35)',
      },
      animation: {
        'spin-slow':  'spin 8s linear infinite',
        'float':      'float 3s ease-in-out infinite',
        'scanline':   'scanline 2s ease-in-out infinite',
        'fade-up':    'fadeUp 0.5s ease both',
        'pulse-dot':  'pulseDot 2s ease-in-out infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%':       { transform: 'translateY(-8px)' },
        },
        scanline: {
          '0%':   { top: '6px'  },
          '50%':  { top: 'calc(100% - 8px)' },
          '100%': { top: '6px'  },
        },
        fadeUp: {
          from: { opacity: '0', transform: 'translateY(16px)' },
          to:   { opacity: '1', transform: 'translateY(0)'    },
        },
        pulseDot: {
          '0%, 100%': { opacity: '1', transform: 'scale(1)'   },
          '50%':       { opacity: '0.5', transform: 'scale(0.8)' },
        },
      },
      borderRadius: {
        xl:  '12px',
        '2xl': '18px',
        '3xl': '24px',
      },
      screens: {
        xs: '375px',
      },
    },
  },
  plugins: [],
};