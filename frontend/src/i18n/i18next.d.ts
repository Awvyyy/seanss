import 'i18next'
import type { Dict } from './en'

// makes t('some.key') type checked, typo in a key = compile error
declare module 'i18next' {
  interface CustomTypeOptions {
    resources: { translation: Dict }
  }
}
