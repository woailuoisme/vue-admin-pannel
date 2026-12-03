<route lang="yaml">
meta:
  permission:
    action: list
    subject: users
</route>

<script setup lang="ts">
import UsersListView from '@/features/users/UsersListView.vue'
</script>

<template>
  <UsersListView />
</template>
