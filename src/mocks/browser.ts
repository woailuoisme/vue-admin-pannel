import { setupWorker } from 'msw/browser'
import { ensureSeeded } from './db'
import { handlers } from './handlers'

export const worker = setupWorker(...handlers)

export async function startMockWorker(): Promise<void> {
  await ensureSeeded()
  await worker.start({
    onUnhandledFrame: 'bypass',
  })
}
