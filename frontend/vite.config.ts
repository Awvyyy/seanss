import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    // same origin for api calls in dev, so no CORS headaches
    proxy: {
      '/api': 'http://localhost:8080',
      '/robots.txt': { target: 'http://localhost:8080', rewrite: () => '/api/seo/robots.txt' },
      '/sitemap.xml': { target: 'http://localhost:8080', rewrite: () => '/api/seo/sitemap.xml' },
    },
  },
})
