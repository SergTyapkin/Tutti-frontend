const contractHeader = 'X-Tutti-Contract'
const contractVersion = '2'

export class ApiContractError extends Error {
  constructor() {
    super('Версии интерфейса и API Tutti не совпадают. Запустите актуальный бэкенд и обновите страницу.')
  }
}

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
      [contractHeader]: contractVersion,
      ...(body && { 'Content-Type': 'application/json' }),
    },
    body: body ? JSON.stringify(body) : undefined,
  })

  const serverContract = response.headers.get(contractHeader)
  if ((serverContract !== null || response.status < 500) && serverContract !== contractVersion) {
    throw new ApiContractError()
  }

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
  if (error instanceof ApiError || error instanceof ApiContractError) return error.message
  return 'Не удалось подключиться к серверу'
}
