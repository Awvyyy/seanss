import { useTranslation } from 'react-i18next'
import { currentLang } from './index'

// re-renders on language switch, and goes into query keys so data refetches in the new language
export function useLang() {
  useTranslation()
  return currentLang()
}
