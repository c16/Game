import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        'neon-cyan': '#00f5ff',
        'neon-pink': '#ff00ff',
        'neon-green': '#39ff14',
        'neon-orange': '#ff6600',
        'neon-purple': '#bf00ff',
        'bg-dark': '#020010',
      },
      fontFamily: {
        mono: ['Courier New', 'Courier', 'monospace'],
      },
      animation: {
        'neon-pulse': 'neonPulse 2s ease-in-out infinite',
        glitch: 'glitch 0.3s infinite',
        flicker: 'flicker 3s infinite',
      },
    },
  },
  plugins: [],
};

export default config;
