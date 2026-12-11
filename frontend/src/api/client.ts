import { currentLang } from '../i18n'

const TOKEN_KEY = 'cinema.token'

export const tokenStorage = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

export class ApiError extends Error {
  status: number
  code: string
  fieldErrors: Record<string, string> | null
  // seconds to wait, only on 429
  retryAfter: number | null

  constructor(status: number, code: string, message: string, fieldErrors: Record<string, string> | null = null,
    retryAfter: number | null = null) {
    super(message)
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
    this.retryAfter = retryAfter
  }
}

let onUnauthorized: (() => void) | null = null

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler
}

type Params = Record<string, string | number | boolean | null | undefined>

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: unknown
  params?: Params
}

export async function api<T>(path: string, { method = 'GET', body, params }: RequestOptions = {}): Promise<T> {
  const url = new URL(`/api${path}`, window.location.origin)
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value))
    }
  }

  const send = (withToken: boolean) => {
    const headers: Record<string, string> = { 'Accept-Language': currentLang() }
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    const token = tokenStorage.get()
    if (withToken && token) headers.Authorization = `Bearer ${token}`
    return fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  }

  let res: Response
  try {
    res = await send(true)
    // expired/broken token: forget it and retry as a guest, public pages should still work
    if (res.status === 401 && tokenStorage.get()) {
      tokenStorage.clear()
      onUnauthorized?.()
      res = await send(false)
    }
  } catch {
    throw new ApiError(0, 'NETWORK', 'Network error')
  }

  const text = await res.text()
  const data = text ? safeJson(text) : undefined

  if (!res.ok) {
    const err = (data ?? {}) as { code?: string; message?: string; fieldErrors?: Record<string, string>; retryAfter?: number }
    throw new ApiError(res.status, err.code ?? 'UNKNOWN', err.message ?? res.statusText, err.fieldErrors ?? null, err.retryAfter ?? null)
  }
  return data as T
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}
