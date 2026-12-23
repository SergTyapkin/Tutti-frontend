import vue from '@vitejs/plugin-vue'
import { getCompatibleVersions } from 'baseline-browser-mapping'
import { defineConfig } from 'vite'

const engines = {
  chrome: 'chrome',
  edge: 'edge',
  firefox: 'firefox',
  safari: 'safari',
  safari_ios: 'ios',
}

const targets = getCompatibleVersions({ targetYear: 2026 })
  .filter(({ browser }) => browser in engines)
  .map(({ browser, version }) => engines[browser] + version)

export default defineConfig({
  plugins: [vue()],
  build: {
    assetsInlineLimit: 0,
    target: targets,
    cssTarget: targets,
  },
  server: {
    host: '127.0.0.1',
    port: 8088,
    strictPort: true,
    proxy: {
      '/api': process.env.TUTTI_API || 'http://127.0.0.1:8000',
    },
  },
  test: {
    include: ['src/**/*.test.js'],
  },
})
