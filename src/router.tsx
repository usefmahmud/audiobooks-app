import { createRootRoute, createRoute, createRouter, Link, Outlet } from '@tanstack/react-router'
import { AppShell } from './components/AppShell'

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

const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: Home })
const exploreRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/explore',
  component: () => <Placeholder title="استكشف" note="البحث والتصنيفات قادمين." />,
})
const libraryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/library',
  component: () => <Placeholder title="مكتبتي" note="المفضلة والعلامات قادمين." />,
})
const adminRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/admin',
  component: () => <Placeholder title="لوحة التحكم" note="إدارة الكتب قادمة." />,
})
const signinRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/signin',
  component: () => <Placeholder title="تسجيل الدخول" note="تسجيل الدخول قادم." />,
})
const bookRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/books/$slug',
  component: () => <Placeholder title="الكتاب" note="صفحة الكتاب قادمة." />,
})
const albumRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/albums/$slug',
  component: () => <Placeholder title="الألبوم" note="صفحة الألبوم قادمة." />,
})
const nowPlayingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/now-playing',
  component: () => <Placeholder title="يُشغَّل الآن" note="المشغل قادم." />,
})

export const router = createRouter({
  routeTree: rootRoute.addChildren([
    indexRoute,
    exploreRoute,
    libraryRoute,
    adminRoute,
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
