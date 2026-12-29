import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { AuthProvider } from '@/features/auth/auth-provider'
import { PlayerProvider } from '@/features/player/player-provider'
import { router } from '@/app/router'
import './styles/tailwind.css'
import './styles.css'
import '@/features/shell/shell.css'
import '@/features/shell/pages.css'
import '@/features/auth/auth.css'
import '@/features/player/player.css'
import '@/features/player/now-playing.css'
import '@/features/catalog/home.css'
import '@/features/catalog/catalog.css'
import '@/features/admin/admin.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <PlayerProvider>
          <RouterProvider router={router} />
        </PlayerProvider>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js')
  })
}
