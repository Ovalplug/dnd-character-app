import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { VitePWA } from 'vite-plugin-pwa';

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
      },
      includeAssets: ['favicon.ico'],
      manifest: {
        name: 'D&D Character Manager',
        short_name: 'DND Manager',
        start_url: '/',
        display: 'standalone',
        background_color: '#1a1a1a',
        theme_color: '#1a1a1a',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      },
    }),
  ],
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;

          // The PDF library and its helpers are only fetched when someone exports.
          // Libraries used only by PDF export stay out of the chunks loaded at startup.
          const onDemand =
            /node_modules[\\/](jspdf|fflate|fast-png|iobuffer|pako|html2canvas|canvg|dompurify|core-js|raf|performance-now|regenerator-runtime|rgbcolor|stackblur-canvas|svg-pathdata|css-line-break|utrie|base64-arraybuffer|text-segmentation|@babel[\\/]runtime|@capacitor[\\/](filesystem|share|synapse))[\\/]/;
          if (onDemand.test(id)) return undefined;

          if (id.includes('vue')) return 'vue-vendor';
          if (id.includes('pinia') || id.includes('vue-router')) return 'app-vendor';
          if (id.includes('workbox') || id.includes('vite-plugin-pwa')) return 'pwa-vendor';

          return 'vendor';
        },
      },
    },
  },
});
