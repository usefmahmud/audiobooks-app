import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { AuthProvider } from './lib/auth'
import { PlayerProvider } from './lib/player'
import { router } from './router'
import './styles.css'
import './styles/layout.css'
import './styles/pages.css'
import './styles/auth.css'
import './styles/player.css'
import './styles/now-playing.css'
import './styles/home.css'
import './styles/catalog.css'
import './styles/admin.css'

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
