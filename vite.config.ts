import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: './', // so it also works under username.github.io/repo-name/
  plugins: [react()],
})
