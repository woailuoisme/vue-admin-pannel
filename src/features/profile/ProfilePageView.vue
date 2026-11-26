<script setup lang="ts">
import { shallowRef } from 'vue'
import { KeyRound, SlidersHorizontal, User } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import PageHeader from '@/components/PageHeader.vue'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuthStore } from '@/stores/auth'
import ProfileGeneralTab from './ProfileGeneralTab.vue'
import ProfileHeaderCard from './ProfileHeaderCard.vue'
import ProfilePreferencesTab from './ProfilePreferencesTab.vue'
import ProfileSecurityTab from './ProfileSecurityTab.vue'

const { t } = useI18n()
const authStore = useAuthStore()

const activeTab = shallowRef<'general' | 'security' | 'preferences'>('general')
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader :title="t('profile.title')" :description="t('profile.description')" />

    <ProfileHeaderCard v-if="authStore.user" :user="authStore.user" />

    <Tabs v-model="activeTab" class="flex flex-col gap-4">
      <TabsList class="w-fit">
        <TabsTrigger value="general">
          <User data-icon="inline-start" />
          {{ t('profile.tabGeneral') }}
        </TabsTrigger>
        <TabsTrigger value="security">
          <KeyRound data-icon="inline-start" />
          {{ t('profile.tabSecurity') }}
        </TabsTrigger>
        <TabsTrigger value="preferences">
          <SlidersHorizontal data-icon="inline-start" />
          {{ t('profile.tabPreferences') }}
        </TabsTrigger>
      </TabsList>

      <TabsContent value="general">
        <ProfileGeneralTab />
      </TabsContent>

      <TabsContent value="security">
        <ProfileSecurityTab />
      </TabsContent>

      <TabsContent value="preferences">
        <ProfilePreferencesTab />
      </TabsContent>
    </Tabs>
  </div>
</template>
