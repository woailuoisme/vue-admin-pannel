<script setup lang="ts">
import { shallowRef, useTemplateRef } from 'vue'
import { KeyRound, SlidersHorizontal, User } from '@lucide/vue'
import { ConfirmDialog } from '@/components/feedback'
import { PageHeader } from '@/components/layout'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuthStore } from '@/stores/auth'
import ProfileGeneralTab from './ProfileGeneralTab.vue'
import ProfileHeaderCard from './ProfileHeaderCard.vue'
import ProfilePreferencesTab from './ProfilePreferencesTab.vue'
import ProfileSecurityTab from './ProfileSecurityTab.vue'
import { m } from '@/paraglide/messages'

type ProfileTab = 'general' | 'security' | 'preferences'

const authStore = useAuthStore()

const activeTab = shallowRef<ProfileTab>('general')
const pendingTab = shallowRef<ProfileTab | null>(null)
const dirtyTabs = shallowRef<Partial<Record<ProfileTab, boolean>>>({})
const generalTabRef = useTemplateRef<InstanceType<typeof ProfileGeneralTab>>('generalTabRef')
const securityTabRef = useTemplateRef<InstanceType<typeof ProfileSecurityTab>>('securityTabRef')

function setTabDirty(tab: ProfileTab, dirty: boolean) {
  if (Boolean(dirtyTabs.value[tab]) === dirty) return
  dirtyTabs.value = { ...dirtyTabs.value, [tab]: dirty }
}

function resetActiveTabForm() {
  if (activeTab.value === 'general') {
    generalTabRef.value?.reset()
  } else if (activeTab.value === 'security') {
    securityTabRef.value?.reset()
  }
}

function handleTabChange(nextVal: string | number) {
  const next = String(nextVal) as ProfileTab
  if (next === activeTab.value) return
  if (dirtyTabs.value[activeTab.value]) {
    pendingTab.value = next
    return
  }
  activeTab.value = next
}

function handleConfirmDiscard() {
  if (!pendingTab.value) return
  const target = pendingTab.value
  pendingTab.value = null
  resetActiveTabForm()
  activeTab.value = target
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader :title="m.profile_title()" :description="m.profile_description()" />

    <ProfileHeaderCard v-if="authStore.user" :user="authStore.user" />

    <Tabs :model-value="activeTab" class="flex flex-col gap-4" @update:model-value="handleTabChange">
      <TabsList class="w-fit">
        <TabsTrigger value="general">
          <User data-icon="inline-start" />
          {{ m.profile_tab_general() }}
        </TabsTrigger>
        <TabsTrigger value="security">
          <KeyRound data-icon="inline-start" />
          {{ m.profile_tab_security() }}
        </TabsTrigger>
        <TabsTrigger value="preferences">
          <SlidersHorizontal data-icon="inline-start" />
          {{ m.profile_tab_preferences() }}
        </TabsTrigger>
      </TabsList>

      <TabsContent value="general">
        <ProfileGeneralTab ref="generalTabRef" @dirty-change="setTabDirty('general', $event)" />
      </TabsContent>

      <TabsContent value="security">
        <ProfileSecurityTab ref="securityTabRef" @dirty-change="setTabDirty('security', $event)" />
      </TabsContent>

      <TabsContent value="preferences">
        <ProfilePreferencesTab />
      </TabsContent>
    </Tabs>

    <ConfirmDialog
      :open="pendingTab !== null"
      :title="m.form_unsaved_title()"
      :description="m.form_unsaved_description()"
      :confirm-label="m.form_discard_changes()"
      variant="destructive"
      @update:open="
        (val) => {
          if (!val) pendingTab = null
        }
      "
      @confirm="handleConfirmDiscard"
    />
  </div>
</template>
