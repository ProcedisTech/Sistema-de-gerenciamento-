import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { PREFIXOS } from './src/pwa/ehRotaPublica.js'
export default defineConfig(({ mode }) => {
  // Prefixo vazio: carrega também as variáveis sem VITE_ (PORT, API_PORT).
  const env = loadEnv(mode, process.cwd(), '')
  const portaDev = Number(env.VITE_PORT || env.PORT || 5173)

  const apiPort = Number(env.API_PORT || 8080)
  const alvoApi = env.VITE_API_PROXY_TARGET || `http://localhost:${apiPort}`

  return {
    plugins: [
      react(),
      VitePWA({
        registerType: 'prompt',
        injectRegister: false,
        includeAssets: ['favicon.svg', 'apple-touch-icon-180x180.png'],
        manifest: {
          name: 'Procedi', short_name: 'Procedi', lang: 'pt-BR',
          display: 'standalone', start_url: '/', scope: '/',
          theme_color: '#14B8A6', background_color: '#ffffff',
          icons: [
            { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
            { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
            { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          navigateFallback: '/index.html',
          navigateFallbackDenylist: PREFIXOS.map((p) => new RegExp('^' + p)),
          maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
          cleanupOutdatedCaches: true,
          // sem runtimeCaching: nenhuma regra para API, Supabase ou R2
        },
      }),
    ],
    optimizeDeps: { include: ['jspdf', 'jspdf-autotable'] },
    server: {
      port: portaDev,
      // porta ocupada é erro, em vez de pular para a próxima
      strictPort: true,
      proxy: {
        '/api': {
        // Spring em :8080; no browser a origem é :5173, então o cookie HttpOnly `jwt` segue same-origin via /api/*.
          target: alvoApi,
          changeOrigin: true,
          // alvo local em HTTP, sem certificado a validar
          secure: false,
          cookieDomainRewrite: { '*': '' },
          cookiePathRewrite: { '*': '/' },
          configure: (proxy) => {
            proxy.on('proxyReq', (proxyReq, req) => {
              if (req.headers.cookie) {
                proxyReq.setHeader('Cookie', req.headers.cookie);
              }
            });
          },
        },
      },
    },
    // Vitest
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/test/setup.js'],
      include: ['src/**/*.{test,spec}.{js,jsx,ts,tsx}'],
      // cobertura medida só no texto de consentimento da jornada
      coverage: {
        provider: 'v8',
        reporter: ['text', 'lcov'],
        include: ['src/components/journey/lgpd/**'],
      },
      css: false,
    },
  }
})
