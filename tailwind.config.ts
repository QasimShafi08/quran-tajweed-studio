import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: '#F6F3EC',
          elevated: '#EFECE3',
          rule: '#DCD6C8',
          ink: '#181715',
          muted: '#635E56',
        },
        lampblack: {
          DEFAULT: '#121110',
          elevated: '#1A1816',
          rule: '#2B2824',
          ink: '#EDE8DE',
          muted: '#968E82',
        },
        botanical: '#236B4E',
        ochre: '#B57C24',
        vermilion: '#A8382B',
        indigoSlate: '#3B5278',
        qalqalahRose: '#9E473B',
        gold: {
          50: '#fffbeb',
          100: '#fef3c7',
          200: '#fde68a',
          300: '#fcd34d',
          400: '#fbbf24',
          500: '#B57C24',
          600: '#9A671C',
          700: '#7D5314',
          800: '#5F3F0F',
          900: '#422B0A',
        },
        emerald: {
          50: '#ecfdf5',
          100: '#d1fae5',
          200: '#a7f3d0',
          300: '#6ee7b7',
          400: '#34d399',
          500: '#236B4E',
          600: '#1D5941',
          700: '#174734',
          800: '#113527',
          900: '#0B241A',
        },
        tajweed: {
          madd: '#B57C24',
          ghunnah: '#236B4E',
          qalqalah: '#9E473B',
          idgham: '#236B4E',
          ikhfa: '#236B4E',
          tarqeeq: '#635E56',
          tafkheem: '#3B5278',
          iqlab: '#236B4E',
          izhar: '#635E56',
        },
      },
      fontFamily: {
        display: ['var(--font-display)', 'Georgia', 'serif'],
        sans: ['var(--font-ui)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
        arabic: ['var(--font-amiri)', 'Amiri', 'Traditional Arabic', 'serif'],
        quran: ['me_quran', 'var(--font-scheherazade)', 'var(--font-amiri)', 'serif'],
      },
      fontSize: {
        'quran-sm': ['1.65rem', { lineHeight: '3.4rem' }],
        'quran-md': ['2.1rem', { lineHeight: '4.4rem' }],
        'quran-lg': ['2.6rem', { lineHeight: '5.5rem' }],
        'quran-xl': ['3.1rem', { lineHeight: '6.5rem' }],
      },
    },
  },
  plugins: [require('@tailwindcss/typography')],
};

export default config;
