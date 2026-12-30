import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { AuthProvider } from '@/features/auth'
import { ToastProvider } from '@/components/ui/toast'
import { PlayerProvider } from '@/features/player'
import { router } from '@/app/router'
import { initAnalytics } from '@/features/analytics'
import { initOfflineSync } from '@/services/api/offline-queue'
import '@/index.css'

initAnalytics()
initOfflineSync()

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
      <ToastProvider>
        <AuthProvider>
          <PlayerProvider>
            <RouterProvider router={router} />
          </PlayerProvider>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  </StrictMode>,
)
