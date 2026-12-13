import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'
import { en } from './en'
import { et } from './et'
import { ru } from './ru'

export const LANGUAGES = ['et', 'en', 'ru'] as const
export type Lang = (typeof LANGUAGES)[number]

// each language named in itself, so you can always find yours
export const LANGUAGE_NAMES: Record<Lang, string> = { et: 'Eesti', en: 'English', ru: 'Русский' }

// <html lang> follows the ui, so screen readers read english and russian in the right voice.
// it has to be subscribed before init, the detected language is set during init and never fires again
i18n.on('languageChanged', () => {
  document.documentElement.lang = currentLang()
})

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      et: { translation: et },
      ru: { translation: ru },
    },
    supportedLngs: LANGUAGES,
    fallbackLng: 'en',
    nonExplicitSupportedLngs: true,
    load: 'languageOnly',
    interpolation: { escapeValue: false },
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: 'cinema.lang',
      caches: ['localStorage'],
    },
  })

export function currentLang(): Lang {
  const lng = i18n.resolvedLanguage ?? 'en'
  return (LANGUAGES as readonly string[]).includes(lng) ? (lng as Lang) : 'en'
}

export default i18n
