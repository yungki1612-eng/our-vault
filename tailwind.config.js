/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      // 코드에 쓰인 white/1·3·6·8 투명도는 기본 스케일에 없어 CSS가 만들어지지 않던 문제(다크 모드 흰 테두리) 수정
      opacity: { 1: '0.01', 3: '0.03', 6: '0.06', 8: '0.08' },
      fontFamily: {
        sans: ['Outfit', 'sans-serif'],
        grotesk: ['"Space Grotesk"', 'sans-serif'],
      },
    },
  },
};
