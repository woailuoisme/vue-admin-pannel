<route lang="yaml">
meta:
  permission:
    action: list
    subject: categories
</route>

<script setup lang="ts">
import CategoriesListView from '@/features/categories/CategoriesListView.vue'
</script>

<template>
  <CategoriesListView />
</template>
