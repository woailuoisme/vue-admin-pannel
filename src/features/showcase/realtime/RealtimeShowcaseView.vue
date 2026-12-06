<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { BellRing, Plug, Power, Radio, RefreshCw, Send, Trash2, Unplug } from '@lucide/vue'
import { PageHeader } from '@/components/layout'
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
import { useCentrifuge, useChannelSubscription } from '@/composables/useCentrifuge'
import { extractErrorMessage } from '@/lib/api-error'
import { formatUtcDateTime } from '@/lib/date'
import { useAuthStore } from '@/stores/auth'
import { m } from '@/paraglide/messages'
import type { RealtimeConnectionState, RealtimeSubscriptionState } from '@/types/realtime'
import { currentLocale } from '@/locales'

const REALTIME_STATE_LABELS: Record<RealtimeConnectionState, () => string> = {
  connected: () => m.realtime_status_connected(),
  connecting: () => m.realtime_status_connecting(),
  disconnected: () => m.realtime_status_disconnected(),
  idle: () => m.realtime_status_idle(),
}

const CONNECTION_TONES: Record<RealtimeConnectionState, StatusDotTone> = {
  connected: 'success',
  connecting: 'warning',
  disconnected: 'danger',
  idle: 'neutral',
}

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
  publishDevMessage,
} = useCentrifuge()

const endpointInput = shallowRef(endpoint.value ?? '/connection/websocket')
const activeChannel = shallowRef('playground:lobby')
const customChannelInput = shallowRef('playground:lobby')
const publishChannel = shallowRef('playground:lobby')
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

const payloadText = shallowRef(buildDefaultPayloadText())
const payloadDirty = shallowRef(false)
const isPublishing = shallowRef(false)
const publishDisabled = computed(() => isPublishing.value || !isDevMode)

watch(currentLocale, () => {
  if (!payloadDirty.value) {
    payloadText.value = buildDefaultPayloadText()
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
const connectionTone = computed(() => CONNECTION_TONES[state.value])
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
  publishChannel.value = target
}

function handleQuickChannelChange(value: unknown) {
  if (typeof value === 'string' && value) {
    applySubscriptionChannel(value)
  }
}

async function sendBroadcast(targetChannel: string, rawPayload: unknown) {
  isPublishing.value = true
  try {
    await publishDevMessage(targetChannel, rawPayload)
    notify.success(m.realtime_publish_success({ channel: targetChannel }))
  } catch (err) {
    const message = extractErrorMessage(err, String(err))
    notify.error(m.realtime_publish_failed({ message }))
  } finally {
    isPublishing.value = false
  }
}

async function handlePublishSubmit() {
  const channel = publishChannel.value.trim()
  if (!channel) {
    notify.warning(m.realtime_target_channel())
    return
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(payloadText.value)
  } catch {
    notify.error(m.realtime_invalid_json())
    return
  }
  await sendBroadcast(channel, parsed)
}

function triggerNotificationPreset() {
  const target = `notifications#${authStore.user?.id ?? 'usr_01'}`
  publishChannel.value = target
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
  publishChannel.value = 'admin:events'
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
            <StatusDot :tone="connectionTone" />
            <span>{{ REALTIME_STATE_LABELS[state]() }}</span>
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
          <FieldGroup>
            <Field>
              <FieldLabel for="publish-channel">{{ m.realtime_target_channel() }}</FieldLabel>
              <Input id="publish-channel" v-model="publishChannel" />
            </Field>

            <Field>
              <FieldLabel for="publish-payload">{{ m.realtime_json_payload() }}</FieldLabel>
              <Textarea
                id="publish-payload"
                v-model="payloadText"
                rows="6"
                class="font-mono text-xs"
                @update:model-value="payloadDirty = true"
              />
            </Field>
          </FieldGroup>

          <div class="flex flex-wrap items-center gap-2">
            <Button type="button" :disabled="publishDisabled" @click="handlePublishSubmit">
              <Send data-icon="inline-start" />
              {{ m.realtime_publish_btn() }}
            </Button>
            <Button type="button" variant="outline" :disabled="publishDisabled" @click="triggerNotificationPreset">
              <BellRing data-icon="inline-start" />
              {{ m.realtime_preset_notify_btn() }}
            </Button>
            <Button type="button" variant="outline" :disabled="publishDisabled" @click="triggerOrderInvalidatePreset">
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
