import { describe, expect, it } from 'vitest'
import { arabicIncludes, normalizeArabic } from './normalize-arabic'

describe('normalizeArabic', () => {
  it('folds alef, ya and ta marbuta variants', () => {
    expect(normalizeArabic('أحمد')).toBe('احمد')
    expect(normalizeArabic('إبراهيم')).toBe('ابراهيم')
    expect(normalizeArabic('مكتبة')).toBe('مكتبه')
    expect(normalizeArabic('على')).toBe('علي')
  })

  it('removes diacritics, tatweel and punctuation', () => {
    expect(normalizeArabic('طَرِيقُ المِلْح')).toBe('طريق الملح')
    expect(normalizeArabic('مـــكتبة، أحمد')).toBe('مكتبه احمد')
  })

  it('converts Arabic-Indic digits and lowercases Latin', () => {
    expect(normalizeArabic('الجزء ٢')).toBe('الجز 2')
    expect(normalizeArabic('Book ۳')).toBe('book 3')
  })
})

describe('arabicIncludes', () => {
  it('matches a query regardless of spelling variants', () => {
    expect(arabicIncludes('مكتبة أحمد', 'مكتبه')).toBe(true)
    expect(arabicIncludes('طريق الملح', 'طَرِيق')).toBe(true)
  })

  it('requires every query word to appear', () => {
    expect(arabicIncludes('طريق الملح', 'طريق القاهرة')).toBe(false)
    expect(arabicIncludes('طريق الملح', 'الملح طريق')).toBe(true)
  })
})
