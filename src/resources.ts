import { categoriesMeta } from '@/features/categories/meta'
import { ordersMeta } from '@/features/orders/meta'
import { productsMeta } from '@/features/products/meta'
import { usersMeta } from '@/features/users/meta'

export const appResources = [categoriesMeta, productsMeta, ordersMeta, usersMeta] as const
