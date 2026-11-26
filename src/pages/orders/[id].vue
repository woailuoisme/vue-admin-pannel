<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { ResourceShowPage } from '@/components/resource'
import { ordersResource } from '@/features/orders/resource'

const route = useRoute('/orders/[id]')
const orderId = computed(() => String(route.params.id))
</script>

<template>
  <ResourceShowPage :resource="ordersResource" :id="orderId" />
</template>
