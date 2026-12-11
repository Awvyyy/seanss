import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

// tab title and meta description for the page. google reads them after rendering the app;
// chat apps dont run js, their previews come from the backend (/api/seo/share via nginx)
export function usePageMeta(title?: string | null, description?: string | null) {
  const { t, i18n } = useTranslation()
  const lang = i18n.resolvedLanguage

  useEffect(() => {
    document.title = title ? `${title} · ${t('brand')}` : t('meta.home')
    document.querySelector('meta[name="description"]')?.setAttribute('content', description || t('meta.description'))
  }, [title, description, t, lang])
}
