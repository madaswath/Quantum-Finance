import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'
import path from 'path'

const envDir = path.resolve(__dirname, '..')

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, envDir, '')
  const useHttps = process.env.VITE_DEV_HTTPS === '1' || process.env.VITE_DEV_HTTPS === 'true'
  const clerkPublishableKey =
    env.VITE_CLERK_PUBLISHABLE_KEY?.trim() || env.CLERK_PUBLISHABLE_KEY?.trim() || ''

  return {
    // Load env from pocketfi_v3/.env (local) — not only frontend/.env
    envDir,
    // If .env has CLERK_PUBLISHABLE_KEY but not VITE_CLERK_PUBLISHABLE_KEY, expose it to the client.
    ...(clerkPublishableKey && !env.VITE_CLERK_PUBLISHABLE_KEY
      ? {
          define: {
            'import.meta.env.VITE_CLERK_PUBLISHABLE_KEY': JSON.stringify(clerkPublishableKey),
          },
        }
      : {}),
    plugins: [react(), ...(useHttps ? [basicSsl()] : [])],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      port: 3000,
      strictPort: useHttps,
      proxy: {
        '/api': {
          target: 'http://localhost:8000',
          changeOrigin: true,
        },
      },
    },
    build: {
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom'],
            'vendor-clerk': ['@clerk/clerk-react'],
            'vendor-charts': ['recharts'],
            'vendor-icons': ['lucide-react'],
          },
        },
      },
    },
  }
})
