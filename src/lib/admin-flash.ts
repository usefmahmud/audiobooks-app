// One-shot message passed between admin routes (e.g. after creating a book
// whose follow-up save had a warning). Uses sessionStorage so it survives the
// route change but never lasts longer than the tab.

const FLASH_KEY = 'audiobooks-admin-flash'

export function setAdminFlash(message: string): void {
  try {
    sessionStorage.setItem(FLASH_KEY, message)
  } catch {
    // storage can be unavailable in private mode; the message is optional.
  }
}

export function takeAdminFlash(): string {
  try {
    const message = sessionStorage.getItem(FLASH_KEY) ?? ''
    if (message) sessionStorage.removeItem(FLASH_KEY)
    return message
  } catch {
    return ''
  }
}
