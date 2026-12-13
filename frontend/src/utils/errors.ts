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

// mantine's close x has no name of its own, a screen reader would just say "button"
const show = (color: string, Icon: typeof IconCheck, message: string) =>
  notifications.show({ color, icon: icon(Icon), message, closeButtonProps: { 'aria-label': i18n.t('common.close') } })

export function notifyError(err: unknown) {
  show('red', IconX, errorMessage(err))
}

export function notifySuccess(message: string) {
  show('green', IconCheck, message)
}

export function notifyWarning(message: string) {
  show('orange', IconAlertTriangle, message)
}
