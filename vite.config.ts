import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The page may only run its own code and only talk to Google's script service, plus the poster sources.
// The passcode is kept in the browser, so this limits what a bad package or a slip in the code could do with it.
// Left out of `npm run dev`, which needs inline scripts to reload.
const csp = {
  name: 'csp',
  apply: 'build' as const,
  transformIndexHtml: () => [{
    tag: 'meta',
    injectTo: 'head-prepend' as const,
    attrs: {
      'http-equiv': 'Content-Security-Policy',
      content: [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src https://fonts.gstatic.com",
        "img-src 'self' data: https:",
        "connect-src 'self' https://script.google.com https://script.googleusercontent.com https://api.tvmaze.com",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'self'",
      ].join('; '),
    },
  }],
}

export default defineConfig({
  base: './', // so it also works under username.github.io/repo-name/
  plugins: [react(), csp],
})
