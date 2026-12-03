import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        // 라이브러리를 앱 코드와 분리해, 앱만 수정했을 때 브라우저가 라이브러리 캐시를 재사용하게 합니다.
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('firebase')) return 'vendor-firebase';
          if (id.includes('recharts') || id.includes('d3-') || id.includes('victory')) return 'vendor-charts';
          if (id.includes('react')) return 'vendor-react';
        },
      },
    },
  },
});
