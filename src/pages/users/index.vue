<route lang="yaml">
meta:
  permission:
    action: list
    subject: users
</route>

<script setup lang="ts">
import { ResourceListPage } from '@/components/resource'
import { usersResource } from '@/features/users/resource'
</script>

<template>
  <ResourceListPage :resource="usersResource" />
</template>
