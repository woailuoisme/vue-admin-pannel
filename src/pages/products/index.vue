<route lang="yaml">
meta:
  permission:
    action: list
    subject: products
</route>

<script setup lang="ts">
import ProductsListView from '@/features/products/ProductsListView.vue'
</script>

<template>
  <ProductsListView />
</template>
