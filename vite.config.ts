import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { signature } from './src/signature.ts'

// The splash signature is part of index.html, so the intro starts with the first paint instead
// of waiting for the JavaScript bundle. The paths come from src/signature.ts (one source).
function splashSignature(): Plugin {
  const marker = '<!--splash-signature-->'
  return {
    name: 'splash-signature',
    transformIndexHtml(html) {
      if (!html.includes(marker)) throw new Error(`index.html is missing ${marker}`)
      const paths = signature.letters.map((d) => `<path d="${d}" fill="currentColor"/>`).join('')
      return html.replace(marker, `<svg class="splash-sig" viewBox="${signature.viewBox}">${paths}</svg>`)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), splashSignature()],
})
