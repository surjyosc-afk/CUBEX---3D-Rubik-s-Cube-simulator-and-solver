import { defineConfig, type Plugin } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * cubejs@1.1.0 is CoffeeScript-compiled UMD/IIFE code that reads/writes `this.Cube`
 * inside `}).call(this)`. In strict-mode ES module bundles (Vite/Rollup production),
 * top-level `this` is `undefined`. Rebinding `.call(this)` to `.call(globalThis)`
 * keeps both worker and module contexts safe.
 */
function cubejsGlobalThisPlugin(): Plugin {
  return {
    name: 'cubejs-globalthis-fix',
    enforce: 'pre',
    transform(code, id) {
      const cleanId = id.split('?')[0]
      if (/[\\/]node_modules[\\/]cubejs[\\/]lib[\\/](cube|solve)\.js$/.test(cleanId)) {
        return {
          code: code
            .replace(/\bthis\.Cube\b/g, 'globalThis.Cube')
            .replace(/\}\)\.call\(this\);?/g, '}).call(globalThis);'),
          map: null,
        }
      }
      return null
    },
  }
}

export default defineConfig({
  plugins: [cubejsGlobalThisPlugin(), react(), tailwindcss()],
  worker: {
    format: 'es',
    plugins: () => [cubejsGlobalThisPlugin()],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes('node_modules/three/') ||
            id.includes('node_modules/@react-three/') ||
            id.includes('node_modules/three-stdlib/')
          ) {
            return 'three-vendor'
          }
          if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/')) {
            return 'react-vendor'
          }
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/tests/setup.ts'],
  },
})
