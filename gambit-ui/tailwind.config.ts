import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#040506',
        surface: '#0A0C0E',
        'surface-2': '#111417',
        'surface-3': '#181C20',
        amber: {
          DEFAULT: '#F5A623',
          dim: 'rgba(245,166,35,0.12)',
        },
        teal: {
          DEFAULT: '#00D4B1',
          dim: 'rgba(0,212,177,0.1)',
        },
        red: {
          DEFAULT: '#FF4560',
          dim: 'rgba(255,69,96,0.1)',
        },
        green: {
          DEFAULT: '#00B386',
          dim: 'rgba(0,179,134,0.1)',
        },
        text: {
          primary: '#F0EDE6',
          secondary: '#9B9692',
          muted: '#4A4743',
        },
        border: 'rgba(255,255,255,0.06)',
        'border-hover': 'rgba(255,255,255,0.12)',
      },
      fontFamily: {
        display: ['Clash Display', 'sans-serif'],
        body: ['DM Sans', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
        label: ['Syne', 'sans-serif'],
      },
      borderRadius: {
        DEFAULT: '6px',
        sm: '4px',
        md: '6px',
        lg: '8px',
        xl: '8px',
        '2xl': '8px',
      },
      animation: {
        ticker: 'ticker 60s linear infinite',
        pulse: 'pulse 2s ease-in-out infinite',
        'fade-in': 'fadeIn 0.4s ease forwards',
        'slide-up': 'slideUp 0.4s ease forwards',
      },
      keyframes: {
        ticker: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        fadeIn: {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        slideUp: {
          from: { opacity: '0', transform: 'translateY(20px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      maxWidth: {
        screen: '1440px',
      },
    },
  },
  plugins: [],
}

export default config
