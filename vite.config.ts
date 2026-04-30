import { defineConfig, loadEnv } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const auth = Buffer.from(`${env.VITE_API_USERNAME}:${env.VITE_API_PASSWORD}`).toString('base64')

  return {
    plugins: [svelte()],
    server: {
      proxy: {
        '/api': {
          target: 'https://aviation-fleet.onrender.com',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api/, ''),
          headers: {
            Authorization: `Basic ${auth}`,
          },
        },
      },
    },
  }
})
