import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react-vendor', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'supabase-vendor', test: /node_modules[\\/]@supabase[\\/]/ },
            { name: 'tanstack-vendor', test: /node_modules[\\/]@tanstack[\\/]/ },
            { name: 'radix-slot', test: /node_modules[\\/]@radix-ui[\\/]react-slot[\\/]/ },
            { name: 'radix-vendor', test: /node_modules[\\/]@radix-ui[\\/]/ },
            { name: 'vaul-vendor', test: /node_modules[\\/]vaul[\\/]/ },
            { name: 'embla-vendor', test: /node_modules[\\/]embla-carousel/ },
            { name: 'lucide-vendor', test: /node_modules[\\/]lucide-react[\\/]/ },
            {
              name: 'ui-vendor',
              test: /node_modules[\\/](class-variance-authority|clsx|tailwind-merge)[\\/]/,
            },
          ],
        },
      },
    },
  },
})
