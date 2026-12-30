export const TAB_ROUTES = ['/', '/explore', '/library', '/signin'] as const
export type TabRoute = (typeof TAB_ROUTES)[number]
