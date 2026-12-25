import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

export default defineConfig(({ mode }) => {
  // Load env vars from the Laravel project root so VITE_GOOGLE_CLIENT_ID
  // (defined in the root .env) reaches the browser via import.meta.env.
  const env = loadEnv(mode, path.resolve(__dirname, '../..'), '')

  const root = path.resolve(__dirname, '../..')

  return {
    root,
    envDir: root,
    publicDir: false,
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    define: {
      'import.meta.env.VITE_GOOGLE_CLIENT_ID': JSON.stringify(
        env.VITE_GOOGLE_CLIENT_ID ||
        env.GOOGLE_CLIENT_ID ||
        '201151005564-es6sfc00po0jmfdqcu4m16fmu6hrj8jv.apps.googleusercontent.com'
      ),
    },
    server: {
      host: '::',
      port: Number(process.env.VITE_PORT || process.env.PORT || 5173),
      strictPort: true,
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:8000',
          changeOrigin: true,
        },
      },
    },
    preview: {
      host: '::',
      port: Number(process.env.VITE_PORT || process.env.PORT || 4173),
    },
    build: {
      outDir: path.resolve(root, 'public/build'),
      emptyOutDir: true,
      manifest: 'manifest.json',
      rollupOptions: {
        input: path.resolve(root, 'resources/js/src/main.tsx'),
      },
    },
  }
})
