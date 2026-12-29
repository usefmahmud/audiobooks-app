import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { AuthProvider } from '@/features/auth'
import { PlayerProvider } from '@/features/player'
import { router } from '@/app/router'
import '@/libs/ui/styles/tokens.css'
import '@/libs/ui/styles/tailwind.css'
import '@/libs/ui/styles/global.css'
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
