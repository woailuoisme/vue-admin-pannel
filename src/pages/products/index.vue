<route lang="yaml">
meta:
  permission:
    action: list
    subject: products
</route>

<script setup lang="ts">
import { ResourceListPage } from '@/components/resource'
import { productsResource } from '@/features/products/resource'
</script>

<template>
  <ResourceListPage :resource="productsResource" />
</template>
