<route lang="yaml">
meta:
  permission:
    action: show
    subject: orders
</route>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import OrdersShowView from '@/features/orders/OrdersShowView.vue'

const route = useRoute('/orders/[id]')
const orderId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''))
</script>

<template>
  <OrdersShowView :id="orderId" />
</template>
