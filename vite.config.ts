import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import scenetest from '@scenetest/vite-plugin'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), scenetest()],
  test: {
    include: ['src/**/*.test.ts'],
  },
  resolve: {
    alias: {
      '@': '.',
    },
  },
})
