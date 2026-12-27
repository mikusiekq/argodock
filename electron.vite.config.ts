import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // Wszystko w jednym folderze, bo ścieżki do okien liczymy względem __dirname.
  main: { build: { rollupOptions: { external: ['koffi', 'original-fs'], output: { chunkFileNames: '[name]-[hash].js' } } } },
  preload: {
    build: { rollupOptions: { output: { format: 'cjs', entryFileNames: 'index.cjs' } } }
  },
  renderer: {
    root: resolve('src/renderer'),
    plugins: [react()],
    build: {
      rollupOptions: {
        input: {
          topbar: resolve('src/renderer/topbar.html'),
          dock: resolve('src/renderer/dock.html'),
          desktop: resolve('src/renderer/desktop.html'),
          titlebar: resolve('src/renderer/titlebar.html'),
          settings: resolve('src/renderer/settings.html'),
          setup: resolve('src/renderer/setup.html')
        }
      }
    }
  }
})
