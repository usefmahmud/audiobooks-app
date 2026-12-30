import { createRootRoute, createRoute, createRouter, lazyRouteComponent, Outlet } from '@tanstack/react-router'
import { AppShell } from '@/features/shell/app-shell'
import { HomePage } from '@/features/catalog/home-page'
import { LoadingState } from '@/components'

const ExplorePage = lazyRouteComponent(() => import('@/features/catalog/explore-page'), 'ExplorePage')
const BookPage = lazyRouteComponent(() => import('@/features/catalog/book-page'), 'BookPage')
const AlbumPage = lazyRouteComponent(() => import('@/features/catalog/album-page'), 'AlbumPage')
const NarratorPage = lazyRouteComponent(() => import('@/features/catalog/narrator-page'), 'NarratorPage')
const AuthorPage = lazyRouteComponent(() => import('@/features/catalog/author-page'), 'AuthorPage')
const AuthorsIndexPage = lazyRouteComponent(() => import('@/features/catalog/people-index-page'), 'AuthorsIndexPage')
const NarratorsIndexPage = lazyRouteComponent(() => import('@/features/catalog/people-index-page'), 'NarratorsIndexPage')
const SeriesPage = lazyRouteComponent(() => import('@/features/catalog/series-page'), 'SeriesPage')
const CollectionsPage = lazyRouteComponent(() => import('@/features/catalog/collections-page'), 'CollectionsPage')
const LibraryPage = lazyRouteComponent(() => import('@/features/library/library-page'), 'LibraryPage')
const NowPlayingPage = lazyRouteComponent(() => import('@/features/player/now-playing-page'), 'NowPlayingPage')
const SignInPage = lazyRouteComponent(() => import('@/features/auth/sign-in-page'), 'SignInPage')
const AccountPage = lazyRouteComponent(() => import('@/features/account/account-page'), 'AccountPage')
const AdminLayout = lazyRouteComponent(() => import('@/features/admin/admin-layout'), 'AdminLayout')
const AdminOverviewPage = lazyRouteComponent(() => import('@/features/admin/admin-overview-page'), 'AdminOverviewPage')
const AdminBooksPage = lazyRouteComponent(() => import('@/features/admin/admin-books-page'), 'AdminBooksPage')
const AdminBookEditorPage = lazyRouteComponent(() => import('@/features/admin/admin-book-editor-page'), 'AdminBookEditorPage')
const AdminAlbumsPage = lazyRouteComponent(() => import('@/features/admin/admin-albums-page'), 'AdminAlbumsPage')
const AdminAlbumEditorPage = lazyRouteComponent(() => import('@/features/admin/admin-album-editor-page'), 'AdminAlbumEditorPage')
const AdminTaxonomyPage = lazyRouteComponent(() => import('@/features/admin/admin-taxonomy-page'), 'AdminTaxonomyPage')
const AdminSeriesPage = lazyRouteComponent(() => import('@/features/admin/admin-series-page'), 'AdminSeriesPage')
const AdminUsersPage = lazyRouteComponent(() => import('@/features/admin/admin-users-page'), 'AdminUsersPage')
const AdminUserDetailPage = lazyRouteComponent(() => import('@/features/admin/admin-user-detail-page'), 'AdminUserDetailPage')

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
  validateSearch: (search: Record<string, unknown>): { q?: string } =>
    typeof search.q === 'string' ? { q: search.q } : {},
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
const adminSeriesRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'series',
  component: AdminSeriesPage,
})
const adminUsersRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'users',
  component: AdminUsersPage,
})
const adminUserDetailRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: 'users/$userId',
  component: AdminUserDetailPage,
})
const signInRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/signin',
  component: SignInPage,
})
const accountRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/account',
  component: AccountPage,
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
const narratorsIndexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/narrators',
  component: NarratorsIndexPage,
})
const narratorRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/narrators/$narratorId',
  component: NarratorPage,
})
const authorsIndexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/authors',
  component: AuthorsIndexPage,
})
const authorRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/authors/$authorId',
  component: AuthorPage,
})
const collectionsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/collections',
  component: CollectionsPage,
})
const seriesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/series/$slug',
  component: SeriesPage,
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
      adminSeriesRoute,
      adminUsersRoute,
      adminUserDetailRoute,
    ]),
    signInRoute,
    accountRoute,
    bookRoute,
    albumRoute,
    narratorsIndexRoute,
    narratorRoute,
    authorsIndexRoute,
    authorRoute,
    collectionsRoute,
    seriesRoute,
    nowPlayingRoute,
  ]),
  defaultPreload: 'intent',
  defaultPendingComponent: () => <LoadingState />,
  defaultPendingMs: 120,
  defaultPendingMinMs: 250,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
