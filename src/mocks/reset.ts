import { resetMockDatabase } from './db'
import { clearIdempotencyCache } from './middleware'

export async function resetMockWorkspace(): Promise<void> {
  clearIdempotencyCache()
  await resetMockDatabase()
}
