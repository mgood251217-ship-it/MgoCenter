const API_URL = (
  import.meta.env.VITE_API_URL || 'https://api.mgood.my.id/api/center'
).replace(/\/+$/, '')

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export function getToken() {
  return sessionStorage.getItem('mgo-center-token') || ''
}

export function setToken(token) {
  sessionStorage.setItem('mgo-center-token', token)
}

export function clearToken() {
  sessionStorage.removeItem('mgo-center-token')
}

async function request(path, options = {}) {
  const token = getToken()
  const headers = new Headers(options.headers || {})
  const formData = options.body instanceof FormData

  if (options.body !== undefined && !formData) {
    headers.set('Content-Type', 'application/json')
  }
  if (token && options.auth !== false) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  let response
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
      body:
        options.body === undefined || formData
          ? options.body
          : JSON.stringify(options.body),
    })
  } catch {
    throw new ApiError('API Center tidak dapat dihubungi.')
  }

  let payload
  try {
    payload = await response.json()
  } catch {
    throw new ApiError('Respons API Center tidak valid.', response.status)
  }

  if (!response.ok || payload.success === false) {
    if (response.status === 401) clearToken()
    throw new ApiError(payload.message || 'Permintaan API Center gagal.', response.status)
  }

  return payload.data
}

export const api = {
  login(usernames, password, recaptchaResponse = '') {
    return request('/auth/login', {
      method: 'POST',
      auth: false,
      body: {
        usernames,
        password,
        'g-recaptcha-response': recaptchaResponse,
      },
    })
  },
  session() {
    return request('/auth/session')
  },
  logout() {
    return request('/auth/logout', { method: 'POST', body: {} })
  },
  post(path, body) {
    return request(path, { method: 'POST', body })
  },
  postForm(path, formData) {
    return request(path, { method: 'POST', body: formData })
  },
  postFormWithProgress(path, formData, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      const token = getToken()
      xhr.open('POST', `${API_URL}${path}`)
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)
      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable) onProgress?.(Math.min(100, Math.floor(event.loaded / event.total * 100)))
      })
      xhr.addEventListener('load', () => {
        let payload
        try { payload = JSON.parse(xhr.responseText) } catch {
          reject(new ApiError(xhr.status === 413 ? 'Ukuran upload melebihi batas server.' : `Respons API Center tidak valid (HTTP ${xhr.status}).`, xhr.status))
          return
        }
        if (xhr.status === 401) clearToken()
        if (xhr.status < 200 || xhr.status >= 300 || payload.success === false) {
          reject(new ApiError(payload.message || 'Permintaan API Center gagal.', xhr.status))
          return
        }
        resolve(payload.data)
      })
      xhr.addEventListener('error', () => reject(new ApiError('Koneksi terputus saat mengirim file.')))
      xhr.addEventListener('abort', () => reject(new ApiError('Upload dibatalkan.')))
      xhr.send(formData)
    })
  },
  async download(path) {
    const headers = new Headers()
    const token = getToken()
    if (token) headers.set('Authorization', `Bearer ${token}`)
    let response
    try {
      response = await fetch(`${API_URL}${path}`, { headers })
    } catch {
      throw new ApiError('API Center tidak dapat dihubungi.')
    }
    if (!response.ok) {
      let payload
      try { payload = await response.json() } catch { payload = null }
      if (response.status === 401) clearToken()
      throw new ApiError(payload?.message || 'File tidak dapat diunduh.', response.status)
    }
    return response.blob()
  },
  delete(path, body = {}) {
    return request(path, { method: 'DELETE', body })
  },
  dashboard() {
    return request('/dashboard')
  },
  get(path) {
    return request(path)
  },
}
