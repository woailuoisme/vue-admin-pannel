import { Archive, CheckCircle2, FileEdit } from '@lucide/vue'
import { defineEnumCatalog } from '@/lib/enum-catalog'
import { m } from '@/paraglide/messages'

export type ProductStatus = 'draft' | 'active' | 'archived'

export const PRODUCT_STATUS_CATALOG = defineEnumCatalog<ProductStatus>([
  {
    value: 'active',
    label: () => m.products_status_active(),
    tabLabel: () => m.products_tabs_active(),
    variant: 'default',
    dot: 'success',
    color: 'success',
    icon: CheckCircle2,
  },
  {
    value: 'draft',
    label: () => m.products_status_draft(),
    tabLabel: () => m.products_tabs_draft(),
    variant: 'outline',
    dot: 'warning',
    color: 'warning',
    icon: FileEdit,
  },
  {
    value: 'archived',
    label: () => m.products_status_archived(),
    tabLabel: () => m.products_tabs_archived(),
    variant: 'secondary',
    dot: 'neutral',
    color: 'neutral',
    icon: Archive,
  },
])
