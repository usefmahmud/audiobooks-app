import { createRootRoute, createRoute, createRouter, Link, Outlet } from '@tanstack/react-router'
import { AppShell } from '@/features/shell/app-shell'
import { SignInPage } from '@/features/auth/sign-in-page'
import { NowPlayingPage } from '@/features/player/now-playing-page'
import { HomePage } from '@/features/catalog/home-page'
import { ExplorePage } from '@/features/catalog/explore-page'
import { BookPage } from '@/features/catalog/book-page'
import { AlbumPage } from '@/features/catalog/album-page'
import { LibraryPage } from '@/features/library/library-page'
import { AdminLayout } from '@/features/admin/admin-layout'
import { AdminOverviewPage } from '@/features/admin/admin-overview-page'
import { AdminBooksPage } from '@/features/admin/admin-books-page'
import { AdminBookEditorPage } from '@/features/admin/admin-book-editor-page'
import { AdminAlbumsPage } from '@/features/admin/admin-albums-page'
import { AdminAlbumEditorPage } from '@/features/admin/admin-album-editor-page'
import { AdminTaxonomyPage } from '@/features/admin/admin-taxonomy-page'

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
