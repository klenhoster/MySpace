import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// In the packaged app, add a strict Content-Security-Policy (dev mode needs inline scripts for hot reload).
const csp = (): Plugin => ({
  name: 'myspace-csp',
  apply: 'build',
  transformIndexHtml: (html) =>
    html.replace(
      '<!--CSP-->',
      `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'" />`,
    ),
})

export default defineConfig({
  base: './',
  plugins: [react(), csp()],
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 1500 },
  server: { port: 5173, strictPort: true },
})
