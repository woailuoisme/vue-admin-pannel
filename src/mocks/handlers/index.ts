import { authHandlers } from './auth'
import { categoryHandlers } from './categories'
import { orderHandlers } from './orders'
import { overviewHandlers } from './overview'
import { permissionHandlers } from './permissions'
import { productHandlers } from './products'
import { realtimeHandlers } from './realtime'
import { showcaseHandlers } from './showcase'
import { tableTransferHandlers } from './table-transfer'
import { uploadHandlers } from './uploads'
import { userHandlers } from './users'

export const handlers = [
  ...authHandlers,
  ...permissionHandlers,
  ...realtimeHandlers,
  ...overviewHandlers,
  ...categoryHandlers,
  ...productHandlers,
  ...orderHandlers,
  ...userHandlers,
  ...showcaseHandlers,
  ...tableTransferHandlers,
  ...uploadHandlers,
]
