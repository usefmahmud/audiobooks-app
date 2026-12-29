const DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g
const TATWEEL = /\u0640/g
const ARABIC_INDIC_DIGITS = /[٠-٩]/g
const EXTENDED_ARABIC_INDIC_DIGITS = /[۰-۹]/g
const PUNCTUATION = /[^\p{L}\p{N}\s]/gu

function toLatinDigit(digit: string) {
  const code = digit.charCodeAt(0)
  return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660)
}

export function normalizeArabic(value: string): string {
  return value
    .normalize('NFKC')
    .replace(DIACRITICS, '')
    .replace(TATWEEL, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ء/g, '')
    .replace(ARABIC_INDIC_DIGITS, toLatinDigit)
    .replace(EXTENDED_ARABIC_INDIC_DIGITS, toLatinDigit)
    .toLowerCase()
    .replace(PUNCTUATION, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function arabicIncludes(text: string, query: string): boolean {
  const normalizedQuery = normalizeArabic(query)
  if (!normalizedQuery) return true
  const haystack = normalizeArabic(text)
  return normalizedQuery.split(' ').every((term) => haystack.includes(term))
}
