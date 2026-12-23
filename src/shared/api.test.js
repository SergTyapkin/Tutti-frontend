import { afterEach, describe, expect, it, vi } from 'vitest'
import { api, ApiContractError, ApiError } from './api.js'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('совместимость с API Tutti', () => {
  it('передаёт версию контракта и обрабатывает обычный ответ сервера', async () => {
    const fetch = vi.fn().mockResolvedValue(
      Response.json({ scopes: {} }, { headers: { 'X-Tutti-Contract': '2' } }),
    )
    vi.stubGlobal('fetch', fetch)

    await expect(api('/session')).resolves.toEqual({ scopes: {} })
    expect(fetch).toHaveBeenCalledWith('/api/session', expect.objectContaining({
      headers: expect.objectContaining({ 'X-Tutti-Contract': '2' }),
    }))
  })

  it.each([undefined, '1'])('обнаруживает несовместимую версию %s', async (version) => {
    const headers = version ? { 'X-Tutti-Contract': version } : {}
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ permissions: [] }, { headers })))

    await expect(api('/session')).rejects.toBeInstanceOf(ApiContractError)
  })

  it('сохраняет статус авторизации и ошибки подключения к API', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json({ detail: 'Войдите в аккаунт' }, {
        status: 401,
        headers: { 'X-Tutti-Contract': '2' },
      }))
      .mockResolvedValueOnce(new Response(null, { status: 502 }))
    vi.stubGlobal('fetch', fetch)

    await expect(api('/session')).rejects.toMatchObject({ status: 401 })
    await expect(api('/session')).rejects.toBeInstanceOf(ApiError)
  })
})
