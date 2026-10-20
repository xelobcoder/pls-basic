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

export async function customFetch<T>({ path, params, headers }: FetchOptions): Promise<T> {
  try {
    const url = buildUrl(path, params)
    const response = await fetch(url, {
      headers: {
        ...getDefaultHeaders(),
        ...headers,
      },
    })

    if (!response.ok) {
      throw await buildHttpError(response, `HTTP error! status: ${response.status}`)
    }

    return response.json()
  } catch (error) {
    console.error('Fetch error:', error)
    throw error
  }
}

export async function customPost<T>({ path, body, headers }: RequestOptions): Promise<T> {
  try {
    const url = buildUrl(path)
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        ...getDefaultHeaders(),
        ...headers,
      },
      body: JSON.stringify(body),
    })

    if (!response.ok) {
      throw await buildHttpError(response, `HTTP error! status: ${response.status}`)
    }

    return response.json()
  } catch (error) {
    console.error('POST error:', error)
    throw error
  }
}

export async function customPostMultipart<T>({ path, body, headers }: MultipartRequestOptions): Promise<T> {
  try {
    const url = buildUrl(path)
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        ...headers,
      },
      body: body,
    })

    if (!response.ok) {
      throw await buildHttpError(response, `HTTP error! status: ${response.status}`)
    }

    return response.json()
  } catch (error) {
    console.error('POST Multipart error:', error)
    throw error
  }
}

export async function customPut<T>({ path, body, headers }: RequestOptions): Promise<T> {
  try {
    const url = buildUrl(path)
    const response = await fetch(url, {
      method: 'PUT',
      headers: {
        ...getDefaultHeaders(),
        ...headers,
      },
      body: JSON.stringify(body),
    })

    if (!response.ok) {
      throw await buildHttpError(response, `HTTP error! status: ${response.status}`)
    }

    return response.json()
  } catch (error) {
    console.error('PUT error:', error)
    throw error
  }
}

export async function customDelete<T>({ path, headers }: FetchOptions): Promise<T> {
  try {
    const url = buildUrl(path)
    const response = await fetch(url, {
      method: 'DELETE',
      headers: {
        ...getDefaultHeaders(),
        ...headers,
      },
    })

    if (!response.ok) {
      throw await buildHttpError(response, `HTTP error! status: ${response.status}`)
    }

    return response.json()
  } catch (error) {
    console.error('DELETE error:', error)
    throw error
  }
}