import { authHandlers } from './auth'
import { categoryHandlers } from './categories'
import { orderHandlers } from './orders'
import { overviewHandlers } from './overview'
import { productHandlers } from './products'
import { showcaseHandlers } from './showcase'
import { uploadHandlers } from './uploads'
import { userHandlers } from './users'

export const handlers = [
  ...authHandlers,
  ...overviewHandlers,
  ...categoryHandlers,
  ...productHandlers,
  ...orderHandlers,
  ...userHandlers,
  ...showcaseHandlers,
  ...uploadHandlers,
]
