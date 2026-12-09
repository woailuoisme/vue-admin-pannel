import { ofetch } from 'ofetch'

/** 仅用于开发期通过 Vite `/_centrifuge/api` 代理向本地 Docker Centrifugo 发送广播消息 */
export async function publishViaDevProxy(channel: string, data: unknown): Promise<void> {
  if (!import.meta.env.DEV) {
    throw new Error('publishViaDevProxy is only available in Vite dev mode')
  }
  const response = await ofetch<{ error?: { code?: number; message?: string } }>('/_centrifuge/api/publish', {
    method: 'POST',
    body: { channel, data },
  })
  if (response?.error) {
    throw new Error(response.error.message || `Centrifugo publish error (${response.error.code})`)
  }
}
