<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { z } from 'zod'
import { BellRing, Plug, Power, Radio, RefreshCw, Send, Trash2, Unplug } from '@lucide/vue'
import { AppForm, FormField, useAppForm } from '@/components/form'
import { PageHeader, REALTIME_CONNECTION_STATE_META } from '@/components/layout'
import { StatusDot, type StatusDotTone } from '@/components/display'
import { EmptyState, ErrorAlert } from '@/components/feedback'
import { notify } from '@/components/notification'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useChannelSubscription, useRealtime } from '@/composables/useRealtime'
import { extractErrorMessage } from '@/lib/api-error'
import { formatUtcDateTime } from '@/lib/date'
import { zMsg } from '@/lib/validation'
import { useAuthStore } from '@/stores/auth'
import { m } from '@/paraglide/messages'
import type { RealtimeSubscriptionState } from '@/types/realtime'
import { currentLocale } from '@/locales'
import { publishViaDevProxy } from './dev-publish'

const SUBSCRIPTION_TONES: Record<RealtimeSubscriptionState, StatusDotTone> = {
  subscribed: 'success',
  subscribing: 'warning',
  unsubscribed: 'neutral',
}

const isDevMode = import.meta.env.DEV
const authStore = useAuthStore()
const {
  state,
  isConnected,
  isConnecting,
  isConfigured,
  error,
  clientId,
  lastConnectedAt,
  endpoint,
  recentMessages,
  connect,
  disconnect,
  reconnect,
  setEndpointOverride,
  clearMessages,
} = useRealtime()

const endpointInput = shallowRef(endpoint.value ?? '/connection/websocket')
const activeChannel = shallowRef('playground:lobby')
const customChannelInput = shallowRef('playground:lobby')

function buildDefaultPayloadText() {
  return JSON.stringify(
    {
      type: 'notification.created',
      title: m.realtime_preset_notify_title(),
      body: m.realtime_preset_notify_body(),
      status: 'success',
      category: 'system',
    },
    null,
    2,
  )
}

const isPublishing = shallowRef(false)
const publishDisabled = computed(() => publishForm.isSubmitting.value || !isDevMode)
const presetDisabled = computed(() => isPublishing.value || !isDevMode)

const publishSchema = z.object({
  channel: z
    .string()
    .trim()
    .min(
      1,
      zMsg(() => m.realtime_target_channel()),
    ),
  payloadText: z.string().refine(
    (val) => {
      try {
        JSON.parse(val)
        return true
      } catch {
        return false
      }
    },
    zMsg(() => m.realtime_invalid_json()),
  ),
})

type PublishFormValues = z.infer<typeof publishSchema>

const publishForm = useAppForm<PublishFormValues>({
  defaultValues: {
    channel: 'playground:lobby',
    payloadText: buildDefaultPayloadText(),
  },
  schema: publishSchema,
  validateOn: 'submit',
  onSubmit: async (values) => {
    const parsed = JSON.parse(values.payloadText) as unknown
    await sendBroadcast(values.channel, parsed, false)
  },
})

watch(currentLocale, () => {
  if (!publishForm.isDirty.value) {
    publishForm.setFieldValue('payloadText', buildDefaultPayloadText())
  }
})

watch(endpoint, (next) => {
  if (next) {
    endpointInput.value = next
  }
})

const { subscriptionState, subscriptionError } = useChannelSubscription(activeChannel)

const quickChannels = computed(() => [
  'playground:lobby',
  'admin:events',
  `notifications#${authStore.user?.id ?? 'usr_01'}`,
])

const lastConnectedLabel = computed(() =>
  lastConnectedAt.value ? formatUtcDateTime(lastConnectedAt.value, currentLocale.value) : '-',
)
const connectionMeta = computed(() => REALTIME_CONNECTION_STATE_META[state.value])
const subscriptionTone = computed(() => SUBSCRIPTION_TONES[subscriptionState.value])

function applyEndpointAndConnect() {
  setEndpointOverride(endpointInput.value)
  connect()
}

function applySubscriptionChannel(nextChannel?: string) {
  const target = (nextChannel ?? customChannelInput.value).trim()
  if (!target) return
  customChannelInput.value = target
  activeChannel.value = target
  publishForm.setFieldValue('channel', target)
}

function handleQuickChannelChange(value: unknown) {
  if (typeof value === 'string' && value) {
    applySubscriptionChannel(value)
  }
}

async function sendBroadcast(targetChannel: string, rawPayload: unknown, trackPresetBusy = true) {
  if (trackPresetBusy) isPublishing.value = true
  try {
    await publishViaDevProxy(targetChannel, rawPayload)
    notify.success(m.realtime_publish_success({ channel: targetChannel }))
  } catch (err) {
    const message = extractErrorMessage(err, String(err))
    notify.error(m.realtime_publish_failed({ message }))
  } finally {
    if (trackPresetBusy) isPublishing.value = false
  }
}

async function handlePublishSubmit() {
  await publishForm.handleSubmit()
}

function triggerNotificationPreset() {
  const target = `notifications#${authStore.user?.id ?? 'usr_01'}`
  publishForm.setFieldValue('channel', target)
  void sendBroadcast(target, {
    type: 'notification.created',
    title: m.realtime_preset_notify_title(),
    body: m.realtime_preset_notify_body(),
    status: 'info',
    category: 'orders',
    inbox: true,
  })
}

function triggerOrderInvalidatePreset() {
  publishForm.setFieldValue('channel', 'admin:events')
  void sendBroadcast('admin:events', {
    type: 'resource.invalidated',
    resource: 'orders',
    reason: 'realtime-demo',
    timestamp: new Date().toISOString(),
  })
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader :title="m.realtime_title()" :description="m.realtime_description()">
      <template #actions>
        <div class="flex flex-wrap items-center gap-2">
          <Badge variant="outline" class="gap-1.5">
            <StatusDot :tone="connectionMeta.tone" />
            <span>{{ connectionMeta.label() }}</span>
          </Badge>
          <Button v-if="!isConnected" type="button" size="sm" :disabled="isConnecting" @click="applyEndpointAndConnect">
            <Plug data-icon="inline-start" />
            {{ m.realtime_connect() }}
          </Button>
          <Button v-else type="button" variant="outline" size="sm" @click="reconnect">
            <RefreshCw data-icon="inline-start" />
            {{ m.realtime_reconnect() }}
          </Button>
          <Button v-if="isConnected || isConnecting" type="button" variant="outline" size="sm" @click="disconnect">
            <Power data-icon="inline-start" />
            {{ m.realtime_disconnect() }}
          </Button>
        </div>
      </template>
    </PageHeader>

    <ErrorAlert v-if="error" :title="m.realtime_connection_error()" :description="error" />
    <ErrorAlert v-if="subscriptionError" :title="m.realtime_subscription_error()" :description="subscriptionError" />

    <div class="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>{{ m.realtime_connection_card_title() }}</CardTitle>
          <CardDescription>{{ m.realtime_connection_card_desc() }}</CardDescription>
        </CardHeader>
        <CardContent class="flex flex-col gap-4">
          <FieldGroup>
            <Field>
              <FieldLabel for="centrifuge-endpoint">{{ m.realtime_endpoint_label() }}</FieldLabel>
              <div class="flex items-center gap-2">
                <Input
                  id="centrifuge-endpoint"
                  v-model="endpointInput"
                  placeholder="wss://centrifugo.example.com/connection/websocket"
                />
                <Button type="button" variant="secondary" @click="applyEndpointAndConnect">
                  {{ m.realtime_apply_endpoint() }}
                </Button>
              </div>
              <FieldDescription>
                {{ isConfigured ? m.realtime_endpoint_hint_active() : m.realtime_endpoint_hint_idle() }}
              </FieldDescription>
            </Field>
          </FieldGroup>

          <div class="grid gap-3 rounded-lg border bg-muted/30 p-3 text-sm sm:grid-cols-3">
            <div class="flex flex-col gap-1">
              <span class="text-xs text-muted-foreground">{{ m.realtime_client_id() }}</span>
              <span class="truncate font-mono text-xs">{{ clientId ?? '-' }}</span>
            </div>
            <div class="flex flex-col gap-1">
              <span class="text-xs text-muted-foreground">{{ m.realtime_last_connected() }}</span>
              <span class="truncate text-xs tabular-nums">{{ lastConnectedLabel }}</span>
            </div>
            <div class="flex flex-col gap-1">
              <span class="text-xs text-muted-foreground">{{ m.realtime_subscription_state() }}</span>
              <div class="flex items-center gap-1.5 text-xs">
                <StatusDot :tone="subscriptionTone" />
                <span class="truncate">{{ activeChannel }} ({{ subscriptionState }})</span>
              </div>
            </div>
          </div>

          <FieldGroup>
            <Field>
              <FieldLabel for="centrifuge-channel">
                {{ m.realtime_subscribe_channel_label() }}
              </FieldLabel>
              <div class="flex items-center gap-2">
                <Input id="centrifuge-channel" v-model="customChannelInput" />
                <Button type="button" variant="outline" @click="applySubscriptionChannel()">
                  <Radio data-icon="inline-start" />
                  {{ m.realtime_switch_channel() }}
                </Button>
              </div>
              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                :model-value="activeChannel"
                @update:model-value="handleQuickChannelChange"
              >
                <ToggleGroupItem v-for="ch in quickChannels" :key="ch" :value="ch">
                  {{ ch }}
                </ToggleGroupItem>
              </ToggleGroup>
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{{ m.realtime_publish_card_title() }}</CardTitle>
          <CardDescription>{{ m.realtime_publish_card_desc() }}</CardDescription>
        </CardHeader>
        <CardContent class="flex flex-col gap-4">
          <AppForm :context="publishForm" hide-submit-footer>
            <FormField id="publish-channel" name="channel" :label="m.realtime_target_channel()">
              <template #default="{ ariaBind, value, setValue }">
                <Input v-bind="ariaBind" :model-value="String(value ?? '')" @update:model-value="setValue" />
              </template>
            </FormField>

            <FormField id="publish-payload" name="payloadText" :label="m.realtime_json_payload()">
              <template #default="{ ariaBind, value, setValue }">
                <Textarea
                  v-bind="ariaBind"
                  rows="6"
                  class="font-mono text-xs"
                  :model-value="String(value ?? '')"
                  @update:model-value="setValue"
                />
              </template>
            </FormField>
          </AppForm>

          <div class="flex flex-wrap items-center gap-2">
            <Button type="button" :disabled="publishDisabled" @click="handlePublishSubmit">
              <Send data-icon="inline-start" />
              {{ m.realtime_publish_btn() }}
            </Button>
            <Button type="button" variant="outline" :disabled="presetDisabled" @click="triggerNotificationPreset">
              <BellRing data-icon="inline-start" />
              {{ m.realtime_preset_notify_btn() }}
            </Button>
            <Button type="button" variant="outline" :disabled="presetDisabled" @click="triggerOrderInvalidatePreset">
              <RefreshCw data-icon="inline-start" />
              {{ m.realtime_preset_invalidate_btn() }}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>

    <Card>
      <CardHeader>
        <CardTitle>{{ m.realtime_stream_title() }}</CardTitle>
        <CardDescription>{{ m.realtime_stream_desc() }}</CardDescription>
        <CardAction>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            :disabled="recentMessages.length === 0"
            @click="clearMessages"
          >
            <Trash2 data-icon="inline-start" />
            {{ m.actions_clear() }}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <EmptyState
          v-if="recentMessages.length === 0"
          :icon="Unplug"
          :title="m.realtime_empty_title()"
          :description="m.realtime_empty_desc()"
        />
        <div v-else class="flex flex-col gap-3">
          <div v-for="msg in recentMessages" :key="msg.id" class="flex flex-col gap-2 rounded-lg border p-3">
            <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div class="flex items-center gap-2">
                <Badge variant="secondary" class="font-mono">{{ msg.channel }}</Badge>
                <span v-if="msg.offset !== undefined" class="text-muted-foreground tabular-nums">
                  #{{ msg.offset }}
                </span>
              </div>
              <span class="text-muted-foreground tabular-nums">
                {{ formatUtcDateTime(msg.receivedAt, currentLocale) }}
              </span>
            </div>
            <pre class="overflow-x-auto rounded-md bg-muted p-2.5 font-mono text-xs">{{
              JSON.stringify(msg.data, null, 2)
            }}</pre>
          </div>
        </div>
      </CardContent>
    </Card>
  </div>
</template>
