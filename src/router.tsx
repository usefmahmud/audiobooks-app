import { createRootRoute, createRoute, createRouter, Outlet } from '@tanstack/react-router'

function Shell() {
  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div style={{ textAlign: 'center' }}>
        <p style={{ color: 'var(--accent-text)', fontWeight: 600, margin: 0 }}>أصداء</p>
        <h1 style={{ fontFamily: 'var(--font-display)', margin: '8px 0' }}>كتب صوتية</h1>
        <p style={{ color: 'var(--muted)', margin: 0 }}>الأساس جاهز — الشرائح الجاية على الطريق.</p>
      </div>
      <Outlet />
    </main>
  )
}

const rootRoute = createRootRoute({ component: Shell })
const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: '/' })

export const router = createRouter({
  routeTree: rootRoute.addChildren([indexRoute]),
  defaultPreload: 'intent',
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
