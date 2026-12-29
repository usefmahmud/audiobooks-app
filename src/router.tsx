import { createRootRoute, createRoute, createRouter, Link, Outlet } from '@tanstack/react-router'
import { AppShell } from './components/AppShell'
import { SignInPage } from './pages/SignInPage'
import { NowPlayingPage } from './pages/NowPlayingPage'
import { HomePage } from './pages/HomePage'
import { ExplorePage } from './pages/ExplorePage'
import { BookPage } from './pages/BookPage'
import { AlbumPage } from './pages/AlbumPage'
import { LibraryPage } from './pages/LibraryPage'
import { AdminLayout } from './pages/admin/AdminLayout'
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage'
import { AdminBooksPage } from './pages/admin/AdminBooksPage'
import { AdminBookEditorPage } from './pages/admin/AdminBookEditorPage'
import { AdminAlbumsPage } from './pages/admin/AdminAlbumsPage'
import { AdminAlbumEditorPage } from './pages/admin/AdminAlbumEditorPage'
import { AdminTaxonomyPage } from './pages/admin/AdminTaxonomyPage'

function Placeholder({ title, note }: { title: string; note: string }) {
  return (
    <section className="placeholder-page">
      <p className="eyebrow">أصداء</p>
      <h1>{title}</h1>
      <p>{note}</p>
      <Link to="/" className="text-link">
        العودة للرئيسية
      </Link>
    </section>
  )
}

function Home() {
  return (
    <section className="placeholder-page">
      <p className="eyebrow">صباح الخير</p>
      <h1>حكايات ترافقك في طريق العودة</h1>
      <p>هنا هتظهر الكتب والألبومات من المكتبة.</p>
    </section>
  )
}

const rootRoute = createRootRoute({
  component: () => (
    <AppShell>
      <Outlet />
    </AppShell>
  ),
})

const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: HomePage })
const exploreRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/explore',
  component: ExplorePage,
})
const libraryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/library',
  component: LibraryPage,
})
const adminRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/admin',
  component: AdminLayout,
})
const adminIndexRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: '/',
  component: AdminOverviewPage,
})
const adminBooksRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'books',
  component: AdminBooksPage,
})
const adminNewBookRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'books/new',
  component: AdminBookEditorPage,
})
const adminBookEditorRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'books/$bookId',
  component: AdminBookEditorPage,
})
const adminAlbumsRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'albums',
  component: AdminAlbumsPage,
})
const adminNewAlbumRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'albums/new',
  component: AdminAlbumEditorPage,
})
const adminAlbumEditorRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'albums/$albumId',
  component: AdminAlbumEditorPage,
})
const adminTaxonomyRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'taxonomy',
  component: AdminTaxonomyPage,
})
const signinRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/signin',
  component: SignInPage,
})
const bookRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/books/$slug',
  component: BookPage,
})
const albumRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/albums/$slug',
  component: AlbumPage,
})
const nowPlayingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/now-playing',
  component: NowPlayingPage,
})

export const router = createRouter({
  routeTree: rootRoute.addChildren([
    indexRoute,
    exploreRoute,
    libraryRoute,
    adminRoute.addChildren([
      adminIndexRoute,
      adminBooksRoute,
      adminNewBookRoute,
      adminBookEditorRoute,
      adminAlbumsRoute,
      adminNewAlbumRoute,
      adminAlbumEditorRoute,
      adminTaxonomyRoute,
    ]),
    signinRoute,
    bookRoute,
    albumRoute,
    nowPlayingRoute,
  ]),
  defaultPreload: 'intent',
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
