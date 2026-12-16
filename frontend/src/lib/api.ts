import { API_CONFIG } from '@/config/api'

const BASE_URL = process.env.NEXT_PUBLIC_API_URL?.trim() || API_CONFIG.getBaseURL()

interface FetchOptions {
  path: string
  params?: Record<string, string | number>
  headers?: Record<string, string>
}

interface RequestOptions extends FetchOptions {
  body?: any
}

interface MultipartRequestOptions extends Omit<RequestOptions, 'body'> {
  body: FormData
}

const buildUrl = (path: string, params?: Record<string, string | number>) => {
  const url = new URL(`${BASE_URL.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`)
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      url.searchParams.append(key, String(value))
    })
  }
  return `/api/backend${url.pathname.replace(new URL(BASE_URL).pathname.replace(/\/+$/, ''), '')}${url.search}`
}

const getDefaultHeaders = () => ({
  'Content-Type': 'application/json',
})

async function buildHttpError(response: Response, fallback: string): Promise<Error> {
  try {
    const payload = await response.json()
    const baseMessage = payload?.error || payload?.message || fallback
    const details = payload?.details
    const message = details ? `${baseMessage}: ${details}` : baseMessage
    return new Error(message)
  } catch {
    return new Error(fallback)
  }
}

let sessionExpiryPromise: Promise<void> | null = null

async function expireSession(response: Response): Promise<boolean> {
  if (typeof window === 'undefined') {
    return false
  }
  window.dispatchEvent(new Event('primebasic-session-expired'))
  if (window.location.pathname.startsWith('/authentication')) {
    return true
  }
  if (!sessionExpiryPromise) {
    console.warn('Unauthorized response from', response.url)
    sessionExpiryPromise = (async () => {
      try {
        await fetch('/api/auth/logout', { method: 'POST' })
      } catch {
        // The login page revalidates the cookie and will reject it if it is still present.
      } finally {
        window.location.replace('/authentication/login')
      }
    })()
  }
  await sessionExpiryPromise
  return true
}

async function request<T>(url: string, init: RequestInit): Promise<T> {
  const response = await fetch(url, init)
  if (response.ok) return response.json()
  if (response.status === 401 && (await expireSession(response))) {
    return new Promise<T>(() => undefined)
  }
  throw await buildHttpError(response, `HTTP error! status: ${response.status}`)
}

export async function customFetch<T>({ path, params, headers }: FetchOptions): Promise<T> {
  try {
    return await request<T>(buildUrl(path, params), {
      headers: {
        ...getDefaultHeaders(),
        ...headers,
      },
    })
  } catch (error) {
    console.error('Fetch error:', error)
    throw error
  }
}

export async function customPost<T>({ path, body, headers }: RequestOptions): Promise<T> {
  try {
    return await request<T>(buildUrl(path), {
      method: 'POST',
      headers: {
        ...getDefaultHeaders(),
        ...headers,
      },
      body: JSON.stringify(body),
    })
  } catch (error) {
    console.error('POST error:', error)
    throw error
  }
}

export async function customPostMultipart<T>({ path, body, headers }: MultipartRequestOptions): Promise<T> {
  try {
    return await request<T>(buildUrl(path), {
      method: 'POST',
      headers: {
        ...headers,
      },
      body: body,
    })
  } catch (error) {
    console.error('POST Multipart error:', error)
    throw error
  }
}

export async function customPut<T>({ path, body, headers }: RequestOptions): Promise<T> {
  try {
    return await request<T>(buildUrl(path), {
      method: 'PUT',
      headers: {
        ...getDefaultHeaders(),
        ...headers,
      },
      body: JSON.stringify(body),
    })
  } catch (error) {
    console.error('PUT error:', error)
    throw error
  }
}

export async function customDelete<T>({ path, headers }: FetchOptions): Promise<T> {
  try {
    return await request<T>(buildUrl(path), {
      method: 'DELETE',
      headers: {
        ...getDefaultHeaders(),
        ...headers,
      },
    })
  } catch (error) {
    console.error('DELETE error:', error)
    throw error
  }
}
