/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        gym: {
          50: '#fbf8f2',
          100: '#f5efe1',
          200: '#ebdebe',
          300: '#dec793',
          400: '#cfab67',
          500: '#c29247',
          600: '#b0793c',
          700: '#8c5a31',
          800: '#73492c',
          900: '#613e28',
          950: '#382014',
          gold: '#f59e0b',
          amber: '#d97706',
          dark: '#0f172a',
          darker: '#090d16',
          card: '#1e293b',
          accent: '#ef4444',
          neon: '#10b981',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Impact', 'Arial Black', 'sans-serif'],
      },
      animation: {
        'pulse-glow': 'pulseGlow 2s infinite',
      },
      keyframes: {
        pulseGlow: {
          '0%, 100%': { opacity: '1', filter: 'drop-shadow(0 0 15px rgba(239, 68, 68, 0.6))' },
          '50%': { opacity: '0.8', filter: 'drop-shadow(0 0 5px rgba(239, 68, 68, 0.3))' },
        },
      },
    },
  },
  plugins: [],
}
