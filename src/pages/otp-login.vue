<route lang="yaml">
meta:
  layout: auth
  public: true
</route>

<script setup lang="ts">
import EmailOtpLoginCard from '@/features/auth/EmailOtpLoginCard.vue'
</script>

<template>
  <EmailOtpLoginCard />
</template>
