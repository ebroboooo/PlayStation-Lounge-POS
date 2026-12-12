import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Writes build-info.json next to the built app, so anyone can tell which kind of build
 * they are looking at (the demo, or a real install) without opening the app.
 */
const buildInfo = (demo: boolean, mode: string): Plugin => ({
  name: 'loungelink-build-info',
  apply: 'build',
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: 'build-info.json',
      source: JSON.stringify(
        { app: 'LoungeLink POS', build: demo ? 'demo' : 'production', mode, demo, builtAt: new Date().toISOString() },
        null,
        2,
      ),
    })
  },
})

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const demoRequested = env.VITE_DEMO === 'true'
  const demo = demoRequested && mode === 'demo'

  // A production build can never take the demo path. The demo needs both the demo mode
  // and VITE_DEMO=true, and asking for the flag anywhere else stops the build here
  // instead of shipping an app that wipes a lounge's data and accepts manager/manager.
  if (demoRequested && mode !== 'demo') {
    throw new Error(
      `VITE_DEMO=true is only allowed in the demo mode, but this build is in "${mode}" mode. ` +
        'Use "npm run build:demo" for the demo, or "npm run build" for a real install.',
    )
  }

  return {
    plugins: [react(), tailwindcss(), buildInfo(demo, mode)],
    build: { target: ['es2022','safari16.4','ios16.4'] },
    define: {
      __DEMO_BUILD__: JSON.stringify(demo),
    },
  }
})
