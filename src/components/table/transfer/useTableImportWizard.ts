import { computed, onScopeDispose, shallowRef } from 'vue'
import { extractErrorMessage } from '@/lib/api-error'
import { i18n } from '@/locales'
import { dryRunServerImport, fetchServerImportJob, inspectServerImportFile, startServerImportJob } from './api'
import type {
  TableImportDryRunResult,
  TableImportInspectResult,
  TableImportJobProgress,
  TableImportMode,
  TableImportWizardStep,
  TableServerImportConfig,
} from './types'

const MAX_IMPORT_FILE_BYTES = 10 * 1024 * 1024
const POLL_INTERVAL_MS = 400

export interface UseTableImportWizardOptions {
  getResource: () => string
  getConfig: () => TableServerImportConfig | undefined
  onTableRefresh: () => Promise<unknown>
}

function isAbort(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { name?: unknown }).name === 'AbortError'
}

/**
 * 服务端表格导入向导状态机：覆盖文件上传解析、智能字段映射、Dry-Run 预校验与弹窗内阻塞轮询进度。
 */
export function useTableImportWizard(options: UseTableImportWizardOptions) {
  const step = shallowRef<TableImportWizardStep>('upload')
  const inspectResult = shallowRef<TableImportInspectResult | null>(null)
  const dryRunResult = shallowRef<TableImportDryRunResult | null>(null)
  const jobProgress = shallowRef<TableImportJobProgress | null>(null)
  const mapping = shallowRef<Record<string, string | null>>({})
  const mode = shallowRef<TableImportMode>('upsert')
  const errorMessage = shallowRef<string | null>(null)

  const inspecting = shallowRef(false)
  const dryRunning = shallowRef(false)
  const starting = shallowRef(false)
  const polling = shallowRef(false)

  let operationGen = 0
  let pollTimer: ReturnType<typeof setTimeout> | null = null
  let activeAbortController: AbortController | null = null

  function clearAsyncState() {
    operationGen += 1
    if (pollTimer !== null) {
      clearTimeout(pollTimer)
      pollTimer = null
    }
    if (activeAbortController) {
      activeAbortController.abort()
      activeAbortController = null
    }
    polling.value = false
  }

  function createAbortSignal(): { gen: number; signal: AbortSignal } {
    if (activeAbortController) {
      activeAbortController.abort()
    }
    activeAbortController = new AbortController()
    return { gen: operationGen, signal: activeAbortController.signal }
  }

  onScopeDispose(clearAsyncState)

  const isJobRunning = computed(
    () => polling.value || jobProgress.value?.status === 'queued' || jobProgress.value?.status === 'processing',
  )

  const isBusy = computed(() => inspecting.value || dryRunning.value || starting.value || isJobRunning.value)

  const missingRequiredFields = computed(() => {
    const config = options.getConfig()
    if (!config) return []
    return config.fields.filter((field) => field.required && !mapping.value[field.key])
  })

  const progressPercent = computed(() => {
    const prog = jobProgress.value
    if (!prog) return 0
    if (prog.status === 'completed') return 100
    if (prog.total <= 0) return 0
    return Math.min(100, Math.round((prog.processed / prog.total) * 100))
  })

  function initDefaultMode() {
    const modes = options.getConfig()?.modes ?? ['upsert', 'create']
    mode.value = modes[0] ?? 'upsert'
  }

  function reset() {
    clearAsyncState()
    step.value = 'upload'
    inspectResult.value = null
    dryRunResult.value = null
    jobProgress.value = null
    mapping.value = {}
    errorMessage.value = null
    inspecting.value = false
    dryRunning.value = false
    starting.value = false
    initDefaultMode()
  }

  async function selectFile(file: File): Promise<boolean> {
    const config = options.getConfig()
    if (!config || isBusy.value) return false

    errorMessage.value = null
    const acceptList = config.accept ?? ['.xlsx', '.csv']
    const lowerName = file.name.toLowerCase()
    if (!acceptList.some((ext) => lowerName.endsWith(ext.toLowerCase()))) {
      errorMessage.value = i18n.global.t('table.import.errors.invalidType', {
        accept: acceptList.join(', '),
      })
      return false
    }

    if (file.size > MAX_IMPORT_FILE_BYTES) {
      errorMessage.value = i18n.global.t('table.import.errors.fileTooLarge', {
        maxMb: Math.round(MAX_IMPORT_FILE_BYTES / (1024 * 1024)),
      })
      return false
    }

    const { gen, signal } = createAbortSignal()
    inspecting.value = true
    dryRunResult.value = null
    jobProgress.value = null
    initDefaultMode()

    try {
      const inspected = await inspectServerImportFile(options.getResource(), file, signal)
      if (gen !== operationGen) return false
      inspectResult.value = inspected
      const initialMapping: Record<string, string | null> = {}
      for (const field of config.fields) {
        initialMapping[field.key] = inspected.suggestedMapping[field.key] ?? null
      }
      mapping.value = initialMapping
      step.value = 'mapping'
      return true
    } catch (error) {
      if (gen !== operationGen || isAbort(error)) return false
      errorMessage.value = extractErrorMessage(error, i18n.global.t('table.import.errors.inspectFailed'))
      return false
    } finally {
      if (gen === operationGen) {
        activeAbortController = null
        inspecting.value = false
      }
    }
  }

  function updateFieldMapping(fieldKey: string, columnHeader: string | null) {
    mapping.value = {
      ...mapping.value,
      [fieldKey]: columnHeader,
    }
  }

  async function runDryRun(): Promise<boolean> {
    if (!inspectResult.value || missingRequiredFields.value.length > 0 || isBusy.value) return false
    const { gen, signal } = createAbortSignal()
    errorMessage.value = null
    dryRunning.value = true
    try {
      const result = await dryRunServerImport(
        options.getResource(),
        {
          fileToken: inspectResult.value.fileToken,
          mapping: { ...mapping.value },
          mode: mode.value,
        },
        signal,
      )
      if (gen !== operationGen) return false
      dryRunResult.value = result
      step.value = 'preview'
      return true
    } catch (error) {
      if (gen !== operationGen || isAbort(error)) return false
      errorMessage.value = extractErrorMessage(error, i18n.global.t('table.import.errors.dryRunFailed'))
      return false
    } finally {
      if (gen === operationGen) {
        activeAbortController = null
        dryRunning.value = false
      }
    }
  }

  async function startImport(): Promise<boolean> {
    if (!inspectResult.value || isBusy.value) return false
    clearAsyncState()
    const { gen, signal } = createAbortSignal()
    errorMessage.value = null
    starting.value = true
    step.value = 'progress'

    const total = Math.max(dryRunResult.value?.validCount ?? inspectResult.value.totalRows, 0)
    jobProgress.value = {
      jobId: '',
      status: 'queued',
      total,
      processed: 0,
      created: 0,
      updated: 0,
      failed: 0,
    }

    try {
      const { jobId } = await startServerImportJob(
        options.getResource(),
        {
          fileToken: inspectResult.value.fileToken,
          mapping: { ...mapping.value },
          mode: mode.value,
        },
        signal,
      )
      if (gen !== operationGen) return false
      starting.value = false
      polling.value = true
      jobProgress.value = {
        ...jobProgress.value,
        jobId,
        status: 'processing',
      }
      await pollJobOnce(jobId, gen)
      return true
    } catch (error) {
      if (gen !== operationGen || isAbort(error)) return false
      starting.value = false
      polling.value = false
      errorMessage.value = extractErrorMessage(error, i18n.global.t('table.import.errors.startFailed'))
      jobProgress.value = {
        ...jobProgress.value,
        status: 'failed',
        errorMessage: errorMessage.value,
      }
      return false
    }
  }

  async function refreshAfterCompletion(progress: TableImportJobProgress, gen: number) {
    try {
      const onCompleted = options.getConfig()?.onCompleted
      if (onCompleted) {
        await onCompleted(progress)
      } else {
        await options.onTableRefresh()
      }
    } catch (error) {
      if (gen !== operationGen) return
      errorMessage.value = extractErrorMessage(error, i18n.global.t('table.import.errors.pollFailed'))
    }
  }

  async function pollJobOnce(jobId: string, gen: number): Promise<void> {
    if (!polling.value || gen !== operationGen) return
    const controller = new AbortController()
    activeAbortController = controller
    try {
      const progress = await fetchServerImportJob(jobId, controller.signal)
      if (activeAbortController === controller) {
        activeAbortController = null
      }
      if (gen !== operationGen) return
      jobProgress.value = progress

      if (progress.status === 'completed' || progress.status === 'failed') {
        polling.value = false
        if (progress.status === 'completed') {
          await refreshAfterCompletion(progress, gen)
        } else if (progress.errorMessage) {
          errorMessage.value = progress.errorMessage
        }
        return
      }

      pollTimer = setTimeout(() => {
        void pollJobOnce(jobId, gen)
      }, POLL_INTERVAL_MS)
    } catch (error) {
      if (activeAbortController === controller) {
        activeAbortController = null
      }
      if (gen !== operationGen || isAbort(error)) {
        return
      }
      polling.value = false
      errorMessage.value = extractErrorMessage(error, i18n.global.t('table.import.errors.pollFailed'))
      if (jobProgress.value) {
        jobProgress.value = {
          ...jobProgress.value,
          status: 'failed',
          errorMessage: errorMessage.value,
        }
      }
    }
  }

  function goToStep(next: TableImportWizardStep) {
    if (isBusy.value) return
    errorMessage.value = null
    step.value = next
  }

  return {
    step,
    inspectResult,
    dryRunResult,
    jobProgress,
    mapping,
    mode,
    errorMessage,
    inspecting,
    dryRunning,
    starting,
    polling,
    isJobRunning,
    isBusy,
    missingRequiredFields,
    progressPercent,
    reset,
    selectFile,
    updateFieldMapping,
    runDryRun,
    startImport,
    goToStep,
  }
}
