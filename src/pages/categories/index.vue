<script setup lang="ts">
import { ResourceListPage } from '@/components/resource'
import { categoriesResource } from '@/features/categories/resource'
</script>

<template>
  <ResourceListPage :resource="categoriesResource" />
</template>
