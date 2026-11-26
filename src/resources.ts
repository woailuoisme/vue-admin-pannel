import { categoriesResource } from '@/features/categories/resource'
import { ordersResource } from '@/features/orders/resource'
import { productsResource } from '@/features/products/resource'
import { usersResource } from '@/features/users/resource'

export const appResources = [
  categoriesResource,
  productsResource,
  ordersResource,
  usersResource,
] as const
