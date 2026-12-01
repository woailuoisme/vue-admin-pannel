<route lang="yaml">
meta:
  permission:
    action: show
    subject: orders
</route>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { ResourceShowPage } from '@/components/resource'
import { ordersResource } from '@/features/orders/resource'

const route = useRoute('/orders/[id]')
const orderId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''))
</script>

<template>
  <ResourceShowPage :resource="ordersResource" :id="orderId" />
</template>
