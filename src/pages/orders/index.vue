<route lang="yaml">
meta:
  permission:
    action: list
    subject: orders
</route>

<script setup lang="ts">
import OrdersListView from '@/features/orders/OrdersListView.vue'
</script>

<template>
  <OrdersListView />
</template>
