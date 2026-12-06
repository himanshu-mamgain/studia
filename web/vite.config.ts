import { defineConfig } from 'vite'

// The Studia site: the home page and the shared login. The app list comes from
// ../ecosystem.json, one folder up, so the dev server may read it.
export default defineConfig({
  // GitHub Pages serves the site from a sub-folder (BASE_PATH=/studia/); elsewhere, the root.
  base: process.env.BASE_PATH ?? '/',
  server: { fs: { allow: ['..'] } },
})
