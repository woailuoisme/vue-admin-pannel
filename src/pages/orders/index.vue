<script setup lang="ts">
import { ResourceListPage } from '@/components/resource'
import { ordersResource } from '@/features/orders/resource'
</script>

<template>
  <ResourceListPage :resource="ordersResource" />
</template>
