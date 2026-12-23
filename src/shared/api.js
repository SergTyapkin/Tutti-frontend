export class ApiError extends Error {
  constructor(status, detail) {
    super(typeof detail === 'string' ? detail : detail.message)
    this.status = status
    this.detail = detail
  }
}

export async function api(path, { method = 'GET', body, signal } = {}) {
  const response = await fetch('/api' + path, {
    method,
    signal,
    credentials: 'same-origin',
    headers: {
      'X-Tutti': '1',
      ...(body && { 'Content-Type': 'application/json' }),
    },
    body: body ? JSON.stringify(body) : undefined,
  })

  if (!response.ok) {
    const data = await response.json().catch(() => null)
    const fallback = response.status === 429
      ? 'Слишком много попыток. Попробуйте через минуту.'
      : 'Сервер недоступен. Повторите попытку.'
    throw new ApiError(response.status, data?.detail || fallback)
  }

  return response.status === 204 ? null : response.json()
}

export function errorText(error) {
  return error instanceof ApiError ? error.message : 'Не удалось подключиться к серверу'
}
