<script setup lang="ts">
import { computed, onScopeDispose, shallowRef, useId, useTemplateRef, watch, type ShallowRef } from 'vue'
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Download, FileSpreadsheet, Upload } from '@lucide/vue'
import { ErrorAlert } from '@/components/feedback'
import { notify } from '@/components/notification'
import { AdaptiveOverlay } from '@/components/overlay'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Field, FieldDescription, FieldGroup, FieldTitle } from '@/components/ui/field'
import { Progress } from '@/components/ui/progress'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { StepTimeline, type StepTimelineItem, type StepTimelineStatus } from '@/components/stepper'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { extractErrorMessage } from '@/lib/api-error'
import { cn } from 'cn'
import { useDataTableContext } from '../context'
import { downloadServerImportFailures, downloadServerImportTemplate } from './api'
import { m } from '@/paraglide/messages'
import type { TableExportFormat, TableImportMode, TableImportWizardStep } from './types'
import { useTableImportWizard } from './useTableImportWizard'

const IGNORE_COLUMN_SENTINEL = '__ignore__'
const STEP_ORDER: readonly TableImportWizardStep[] = ['upload', 'mapping', 'preview', 'progress']
const STEP_LABELS: Record<TableImportWizardStep, () => string> = {
  upload: () => m.table_import_steps_upload(),
  mapping: () => m.table_import_steps_mapping(),
  preview: () => m.table_import_steps_preview(),
  progress: () => m.table_import_steps_progress(),
}

const open = defineModel<boolean>('open', { default: false })

const ctx = useDataTableContext()
const idPrefix = useId()
const fileInputRef = useTemplateRef<HTMLInputElement>('fileInputRef')
const dragActive = shallowRef(false)
const downloadingTemplate = shallowRef(false)
const downloadingFailures = shallowRef(false)
let downloadAbortController: AbortController | null = null

function abortInFlightDownload() {
  if (downloadAbortController) {
    downloadAbortController.abort()
    downloadAbortController = null
  }
}

onScopeDispose(abortInFlightDownload)

const importConfig = computed(() => ctx.serverImport())
const resourceName = computed(() => importConfig.value?.resource || ctx.list.resource)

const wizard = useTableImportWizard({
  getResource: () => resourceName.value,
  getConfig: () => importConfig.value,
  onTableRefresh: () => ctx.list.refetch(),
})

watch(
  open,
  (isOpen) => {
    if (!isOpen) {
      abortInFlightDownload()
    }
    wizard.reset()
    dragActive.value = false
  },
  { immediate: true },
)

const currentStepNumber = computed(() => Math.max(1, STEP_ORDER.indexOf(wizard.step.value) + 1))
const wizardSteps = computed<StepTimelineItem[]>(() =>
  STEP_ORDER.map((stepKey, idx) => {
    const stepNum = idx + 1
    const isCurrent = stepNum === currentStepNumber.value
    const canClickBack = !wizard.isBusy.value && wizard.step.value !== 'progress' && stepNum < currentStepNumber.value

    let status: StepTimelineStatus
    if (stepNum < currentStepNumber.value) {
      status = 'completed'
    } else if (isCurrent) {
      if (wizard.inspecting.value || wizard.dryRunning.value || wizard.starting.value || wizard.isJobRunning.value) {
        status = 'loading'
      } else if (
        (stepKey === 'progress' && progressData.value?.status === 'failed') ||
        (stepKey !== 'progress' && Boolean(wizard.errorMessage.value))
      ) {
        status = 'error'
      } else if (stepKey === 'progress' && progressData.value?.status === 'completed') {
        status = 'completed'
      } else {
        status = 'active'
      }
    } else {
      status = 'pending'
    }

    return {
      key: stepKey,
      label: STEP_LABELS[stepKey](),
      status,
      disabled: !canClickBack && !isCurrent,
    }
  }),
)

function handleStepSelect(nextStep: number | undefined) {
  if (nextStep === undefined || wizard.isBusy.value || wizard.step.value === 'progress') return
  if (nextStep < 1 || nextStep >= currentStepNumber.value) return
  const targetKey = STEP_ORDER[nextStep - 1]
  if (targetKey) {
    wizard.goToStep(targetKey)
  }
}
const acceptAttr = computed(() => (importConfig.value?.accept ?? ['.xlsx', '.csv']).join(','))
const supportedModes = computed<readonly TableImportMode[]>(() => importConfig.value?.modes ?? ['upsert', 'create'])
const fields = computed(() => importConfig.value?.fields ?? [])
const inspectData = computed(() => wizard.inspectResult.value)
const dryRunData = computed(() => wizard.dryRunResult.value)
const progressData = computed(() => wizard.jobProgress.value)
const previewColumns = computed(() => {
  const first = dryRunData.value?.previewRows[0]
  return first ? Object.keys(first) : []
})
const jobStatusLabel = computed(() => {
  if (wizard.isJobRunning.value) return m.table_import_job_processing()
  if (progressData.value?.status === 'completed') return m.table_import_job_completed()
  return m.table_import_job_failed()
})

function triggerFileSelect() {
  if (wizard.isBusy.value) return
  fileInputRef.value?.click()
}

function handleFileInputChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) {
    void wizard.selectFile(file)
  }
}

function handleDrop(event: DragEvent) {
  dragActive.value = false
  if (wizard.isBusy.value) return
  const file = event.dataTransfer?.files?.[0]
  if (file) {
    void wizard.selectFile(file)
  }
}

async function runDownloadTask(
  pendingFlag: ShallowRef<boolean>,
  fallbackError: () => string,
  task: (signal: AbortSignal) => Promise<void>,
) {
  if (pendingFlag.value) return
  abortInFlightDownload()
  const controller = new AbortController()
  downloadAbortController = controller
  const { signal } = controller
  pendingFlag.value = true
  try {
    await task(signal)
  } catch (error) {
    if (signal.aborted || (error as { name?: unknown })?.name === 'AbortError') return
    notify.error(extractErrorMessage(error, fallbackError()))
  } finally {
    if (downloadAbortController === controller) {
      downloadAbortController = null
    }
    pendingFlag.value = false
  }
}

function handleDownloadTemplate(format: TableExportFormat) {
  void runDownloadTask(
    downloadingTemplate,
    () => m.table_import_errors_template_failed(),
    (signal) => downloadServerImportTemplate(resourceName.value, format, resourceName.value, signal),
  )
}

function handleDownloadFailures() {
  const jobId = progressData.value?.jobId
  if (!jobId) return
  const fallbackName = progressData.value?.failureReportFilename || `${resourceName.value}-import-failures.xlsx`
  void runDownloadTask(
    downloadingFailures,
    () => m.table_import_errors_failure_report_failed(),
    (signal) => downloadServerImportFailures(jobId, 'xlsx', fallbackName, signal),
  )
}

function onModeChange(value: unknown) {
  if (value === 'upsert' || value === 'create') {
    wizard.mode.value = value
  }
}

function resolveSelectValue(fieldKey: string): string {
  return wizard.mapping.value[fieldKey] || IGNORE_COLUMN_SENTINEL
}

function onMappingSelect(fieldKey: string, value: unknown) {
  if (typeof value !== 'string') return
  wizard.updateFieldMapping(fieldKey, value === IGNORE_COLUMN_SENTINEL ? null : value)
}

function getSampleValue(fieldKey: string): string {
  const mappedHeader = wizard.mapping.value[fieldKey]
  if (!mappedHeader || !inspectData.value?.sampleRows.length) return '—'
  const val = inspectData.value.sampleRows[0]?.[mappedHeader]
  return val !== undefined && val !== '' ? val : '—'
}
</script>

<template>
  <AdaptiveOverlay
    v-model:open="open"
    :title="m.table_import_title()"
    :description="m.table_import_description()"
    :options="{ presentation: 'dialog', size: '2xl', scrollable: 'body', responsive: 'drawer' }"
    :busy="wizard.isBusy.value"
  >
    <div class="flex flex-col gap-5">
      <StepTimeline
        :model-value="currentStepNumber"
        :steps="wizardSteps"
        :linear="false"
        @update:model-value="handleStepSelect"
      />

      <ErrorAlert
        v-if="wizard.errorMessage.value"
        :title="m.table_import_error_title()"
        :description="wizard.errorMessage.value"
        :show-retry="false"
      />

      <div v-if="wizard.step.value === 'upload'" class="flex flex-col gap-4">
        <div
          class="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed bg-muted/30 px-6 py-8 text-center transition-colors"
          :class="cn(dragActive && 'border-primary bg-primary/5')"
          @dragover.prevent="dragActive = true"
          @dragleave.prevent="dragActive = false"
          @drop.prevent="handleDrop"
        >
          <input ref="fileInputRef" type="file" :accept="acceptAttr" class="sr-only" @change="handleFileInputChange" />
          <Spinner v-if="wizard.inspecting.value" class="size-6 text-primary" />
          <FileSpreadsheet v-else class="size-8 text-muted-foreground" />
          <div class="flex flex-col gap-1">
            <p class="text-sm font-medium">
              {{ wizard.inspecting.value ? m.table_import_inspecting() : m.table_import_dropzone_title() }}
            </p>
            <p class="text-xs text-muted-foreground">
              {{ m.table_import_dropzone_hint() }}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            :disabled="wizard.inspecting.value"
            @click="triggerFileSelect"
          >
            <Upload data-icon="inline-start" />
            {{ m.table_import_choose_file() }}
          </Button>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3">
          <div class="flex flex-col gap-0.5">
            <span class="text-sm font-medium">{{ m.table_import_template_title() }}</span>
            <span class="text-xs text-muted-foreground">{{ m.table_import_template_desc() }}</span>
          </div>
          <div class="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              :disabled="downloadingTemplate"
              @click="handleDownloadTemplate('xlsx')"
            >
              <Spinner v-if="downloadingTemplate" data-icon="inline-start" />
              <Download v-else data-icon="inline-start" />
              {{ m.table_import_download_xlsx_template() }}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              :disabled="downloadingTemplate"
              @click="handleDownloadTemplate('csv')"
            >
              {{ m.table_import_download_csv_template() }}
            </Button>
          </div>
        </div>
      </div>

      <div v-else-if="wizard.step.value === 'mapping' && inspectData" class="flex flex-col gap-4">
        <div
          class="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 px-4 py-2.5 text-xs"
        >
          <div class="flex items-center gap-2">
            <Badge variant="secondary">{{ inspectData.filename }}</Badge>
            <span class="text-muted-foreground">
              {{ m.table_import_detected_rows({ rows: inspectData.totalRows, cols: inspectData.headers.length }) }}
            </span>
          </div>
          <Button type="button" variant="ghost" size="xs" @click="wizard.goToStep('upload')">
            {{ m.table_import_reupload() }}
          </Button>
        </div>

        <FieldGroup v-if="supportedModes.length > 1">
          <Field>
            <FieldTitle :id="`${idPrefix}-mode-label`">{{ m.table_import_mode_label() }}</FieldTitle>
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              :aria-labelledby="`${idPrefix}-mode-label`"
              :model-value="wizard.mode.value"
              @update:model-value="onModeChange"
            >
              <ToggleGroupItem v-for="modeItem in supportedModes" :key="modeItem" :value="modeItem">
                {{
                  modeItem === 'upsert'
                    ? m.table_import_mode_upsert({ key: importConfig?.upsertKeyLabel?.() ?? 'ID' })
                    : m.table_import_mode_create()
                }}
              </ToggleGroupItem>
            </ToggleGroup>
            <FieldDescription>{{ m.table_import_mode_desc() }}</FieldDescription>
          </Field>
        </FieldGroup>

        <Alert v-if="wizard.missingRequiredFields.value.length > 0">
          <AlertTriangle />
          <AlertTitle>{{ m.table_import_missing_required_title() }}</AlertTitle>
          <AlertDescription>
            {{
              m.table_import_missing_required_desc({
                fields: wizard.missingRequiredFields.value.map((f) => f.label()).join('、'),
              })
            }}
          </AlertDescription>
        </Alert>

        <ScrollArea class="max-h-72 rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{{ m.table_import_mapping_target_col() }}</TableHead>
                <TableHead>{{ m.table_import_mapping_source_col() }}</TableHead>
                <TableHead>{{ m.table_import_mapping_sample_col() }}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow v-for="field in fields" :key="field.key">
                <TableCell class="font-medium">
                  <div class="flex items-center gap-1.5">
                    <span>{{ field.label() }}</span>
                    <Badge v-if="field.required" variant="secondary">
                      {{ m.table_import_required_badge() }}
                    </Badge>
                  </div>
                  <p v-if="field.hint" class="text-xs font-normal text-muted-foreground">
                    {{ field.hint() }}
                  </p>
                </TableCell>
                <TableCell class="w-56">
                  <Select
                    :model-value="resolveSelectValue(field.key)"
                    @update:model-value="(val) => onMappingSelect(field.key, val)"
                  >
                    <SelectTrigger class="w-full" :aria-label="field.label()">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem :value="IGNORE_COLUMN_SENTINEL">
                          {{ m.table_import_ignore_column() }}
                        </SelectItem>
                        <SelectItem v-for="header in inspectData.headers" :key="header" :value="header">
                          {{ header }}
                        </SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell class="max-w-44 truncate text-xs text-muted-foreground">
                  {{ getSampleValue(field.key) }}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </ScrollArea>
      </div>

      <div v-else-if="wizard.step.value === 'preview' && dryRunData" class="flex flex-col gap-4">
        <div class="grid grid-cols-2 gap-3">
          <Card>
            <CardContent class="flex items-center justify-between py-3">
              <span class="text-sm text-muted-foreground">{{ m.table_import_valid_count_label() }}</span>
              <Badge variant="default" class="tabular-nums">{{ dryRunData.validCount }}</Badge>
            </CardContent>
          </Card>
          <Card>
            <CardContent class="flex items-center justify-between py-3">
              <span class="text-sm text-muted-foreground">{{ m.table_import_error_count_label() }}</span>
              <Badge :variant="dryRunData.errorCount > 0 ? 'destructive' : 'secondary'" class="tabular-nums">
                {{ dryRunData.errorCount }}
              </Badge>
            </CardContent>
          </Card>
        </div>

        <Alert v-if="dryRunData.errorCount > 0" variant="destructive">
          <AlertTriangle />
          <AlertTitle>{{ m.table_import_preview_errors_title() }}</AlertTitle>
          <AlertDescription>{{ m.table_import_preview_errors_desc() }}</AlertDescription>
        </Alert>

        <div v-if="dryRunData.errors.length > 0" class="flex flex-col gap-2">
          <span class="text-xs font-medium text-muted-foreground">{{ m.table_import_error_rows_table_title() }}</span>
          <ScrollArea class="max-h-44 rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead class="w-20">{{ m.table_import_error_row_col() }}</TableHead>
                  <TableHead class="w-32">{{ m.table_import_error_field_col() }}</TableHead>
                  <TableHead>{{ m.table_import_error_reason_col() }}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-for="(err, idx) in dryRunData.errors" :key="`${err.row}-${err.field}-${idx}`">
                  <TableCell class="font-mono text-xs">#{{ err.row }}</TableCell>
                  <TableCell class="text-xs">{{ err.column || err.field || '—' }}</TableCell>
                  <TableCell class="text-xs text-destructive">{{ err.message }}</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </ScrollArea>
        </div>

        <div v-if="dryRunData.previewRows.length > 0 && previewColumns.length > 0" class="flex flex-col gap-2">
          <span class="text-xs font-medium text-muted-foreground">{{ m.table_import_valid_sample_table_title() }}</span>
          <ScrollArea class="max-h-44 rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead v-for="colKey in previewColumns" :key="colKey" class="text-xs">
                    {{ colKey }}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-for="(row, rowIdx) in dryRunData.previewRows" :key="rowIdx">
                  <TableCell v-for="colKey in previewColumns" :key="colKey" class="max-w-36 truncate text-xs">
                    {{ row[colKey] ?? '—' }}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </ScrollArea>
        </div>
      </div>

      <div v-else-if="wizard.step.value === 'progress' && progressData" class="flex flex-col gap-5 py-2">
        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between text-sm">
            <div class="flex items-center gap-2 font-medium">
              <Spinner v-if="wizard.isJobRunning.value" class="size-4 text-primary" />
              <CheckCircle2 v-else-if="progressData.status === 'completed'" class="size-4 text-primary" />
              <AlertTriangle v-else class="size-4 text-destructive" />
              <span>{{ jobStatusLabel }}</span>
            </div>
            <span class="text-xs text-muted-foreground tabular-nums">
              {{ progressData.processed }} / {{ progressData.total }} ({{ wizard.progressPercent.value }}%)
            </span>
          </div>
          <Progress :model-value="wizard.progressPercent.value" class="h-2" />
        </div>

        <div v-if="!wizard.isJobRunning.value" class="grid grid-cols-3 gap-3">
          <Card>
            <CardContent class="flex flex-col gap-1 py-3">
              <span class="text-xs text-muted-foreground">{{ m.table_import_result_created() }}</span>
              <span class="text-xl font-semibold tabular-nums">{{ progressData.created }}</span>
            </CardContent>
          </Card>
          <Card>
            <CardContent class="flex flex-col gap-1 py-3">
              <span class="text-xs text-muted-foreground">{{ m.table_import_result_updated() }}</span>
              <span class="text-xl font-semibold tabular-nums">{{ progressData.updated }}</span>
            </CardContent>
          </Card>
          <Card>
            <CardContent class="flex flex-col gap-1 py-3">
              <span class="text-xs text-muted-foreground">{{ m.table_import_result_failed() }}</span>
              <span
                class="text-xl font-semibold tabular-nums"
                :class="cn(progressData.failed > 0 && 'text-destructive')"
              >
                {{ progressData.failed }}
              </span>
            </CardContent>
          </Card>
        </div>

        <div
          v-if="!wizard.isJobRunning.value && progressData.failed > 0"
          class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3"
        >
          <div class="flex flex-col gap-0.5">
            <span class="text-sm font-medium">{{ m.table_import_failure_report_title() }}</span>
            <span class="text-xs text-muted-foreground">{{ m.table_import_failure_report_desc() }}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            :disabled="downloadingFailures"
            @click="handleDownloadFailures"
          >
            <Spinner v-if="downloadingFailures" data-icon="inline-start" />
            <Download v-else data-icon="inline-start" />
            {{ m.table_import_download_failure_report() }}
          </Button>
        </div>
      </div>
    </div>

    <template #footer="{ requestClose }">
      <template v-if="wizard.step.value === 'upload'">
        <Button type="button" variant="outline" :disabled="wizard.isBusy.value" @click="requestClose">
          {{ m.actions_cancel() }}
        </Button>
      </template>

      <template v-else-if="wizard.step.value === 'mapping'">
        <Button type="button" variant="outline" :disabled="wizard.isBusy.value" @click="wizard.goToStep('upload')">
          <ArrowLeft data-icon="inline-start" />
          {{ m.table_import_back_step() }}
        </Button>
        <Button
          type="button"
          :disabled="wizard.isBusy.value || wizard.missingRequiredFields.value.length > 0"
          @click="void wizard.runDryRun()"
        >
          {{ m.table_import_run_dry_run() }}
          <Spinner v-if="wizard.dryRunning.value" data-icon="inline-end" />
          <ArrowRight v-else data-icon="inline-end" />
        </Button>
      </template>

      <template v-else-if="wizard.step.value === 'preview'">
        <Button type="button" variant="outline" :disabled="wizard.isBusy.value" @click="wizard.goToStep('mapping')">
          <ArrowLeft data-icon="inline-start" />
          {{ m.table_import_back_step() }}
        </Button>
        <Button
          type="button"
          :disabled="wizard.isBusy.value || (dryRunData?.validCount ?? 0) === 0"
          @click="void wizard.startImport()"
        >
          <Spinner v-if="wizard.starting.value" data-icon="inline-start" />
          <Upload v-else data-icon="inline-start" />
          {{ m.table_import_start_import({ count: dryRunData?.validCount ?? 0 }) }}
        </Button>
      </template>

      <template v-else>
        <Button
          v-if="!wizard.isBusy.value && progressData?.status === 'failed'"
          type="button"
          variant="outline"
          @click="wizard.goToStep(dryRunData ? 'preview' : 'upload')"
        >
          <ArrowLeft data-icon="inline-start" />
          {{ m.table_import_back_step() }}
        </Button>
        <Button type="button" :disabled="wizard.isBusy.value" @click="requestClose">
          {{ wizard.isBusy.value ? m.table_import_processing_wait() : m.table_import_done_close() }}
        </Button>
      </template>
    </template>
  </AdaptiveOverlay>
</template>
