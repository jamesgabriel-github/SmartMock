import { htmlLang, type Language } from '../../i18n/t'

/** A score: whole as a whole number, otherwise with this many decimals. */
export function scoreText(score: number, language: Language, decimals: number) {
  return new Intl.NumberFormat(`${htmlLang[language]}-PH`, {
    minimumFractionDigits: Number.isInteger(score) ? 0 : decimals,
    maximumFractionDigits: decimals,
  }).format(score)
}
