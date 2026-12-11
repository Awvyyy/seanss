import { notifications } from '@mantine/notifications'
import { IconAlertTriangle, IconCheck, IconX } from '@tabler/icons-react'
import { createElement } from 'react'
import i18n from '../i18n'
import { ApiError } from '../api/client'
import type { Dict } from '../i18n/en'

type ErrorCode = keyof Dict['errors']

export function errorCode(err: unknown): string {
  return err instanceof ApiError ? err.code : 'NETWORK'
}

export function errorMessage(err: unknown): string {
  const code = errorCode(err)
  if (code === 'TOO_MANY_ATTEMPTS' && err instanceof ApiError && err.retryAfter) {
    return i18n.t('errors.tooManyWait', { count: Math.ceil(err.retryAfter / 60) })
  }
  if (code in i18n.getResource('en', 'translation', 'errors')) {
    return i18n.t(`errors.${code as ErrorCode}`)
  }
  return err instanceof ApiError && err.message ? err.message : i18n.t('errors.UNKNOWN')
}

// toasts get a status icon instead of mantine's colored stripe down the left edge
const icon = (Icon: typeof IconCheck) => createElement(Icon, { size: 16, stroke: 2.4 })

export function notifyError(err: unknown) {
  notifications.show({ color: 'red', icon: icon(IconX), message: errorMessage(err) })
}

export function notifySuccess(message: string) {
  notifications.show({ color: 'green', icon: icon(IconCheck), message })
}

export function notifyWarning(message: string) {
  notifications.show({ color: 'orange', icon: icon(IconAlertTriangle), message })
}
