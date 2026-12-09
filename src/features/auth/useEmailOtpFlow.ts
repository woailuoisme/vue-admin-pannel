import { onScopeDispose, shallowRef } from 'vue'
import { notify } from '@/components/notification'
import { isApiError } from '@/lib/api-error'
import type { EmailOtpPurpose } from '@/features/auth/api'
import { m } from '@/paraglide/messages'
import { sendEmailOtp } from './api'

export interface UseEmailOtpFlowOptions {
  purpose: EmailOtpPurpose
  initialEmail?: string
  onResendError?: (error: unknown) => void
}

export function useEmailOtpFlow(options: UseEmailOtpFlowOptions) {
  const email = shallowRef(options.initialEmail ?? '')
  const debugOtp = shallowRef<string | null>(null)
  const cooldownSeconds = shallowRef(0)
  const resending = shallowRef(false)

  let cooldownTimer: ReturnType<typeof setInterval> | null = null

  function clearCooldownTimer() {
    if (cooldownTimer !== null) {
      clearInterval(cooldownTimer)
      cooldownTimer = null
    }
  }

  function startCooldown(seconds: number) {
    clearCooldownTimer()
    cooldownSeconds.value = Math.max(0, Math.floor(seconds))
    if (cooldownSeconds.value <= 0) return

    cooldownTimer = setInterval(() => {
      if (cooldownSeconds.value <= 1) {
        cooldownSeconds.value = 0
        clearCooldownTimer()
        return
      }
      cooldownSeconds.value -= 1
    }, 1000)
  }

  onScopeDispose(clearCooldownTimer)

  async function sendCode(targetEmail: string) {
    const normalized = targetEmail.trim()
    const res = await sendEmailOtp({
      email: normalized,
      purpose: options.purpose,
    })
    email.value = normalized
    debugOtp.value = res.debugOtp ?? null
    startCooldown(res.cooldownSeconds)
    notify.success(m.auth_otp_sent_toast({ email: normalized }))
    return res
  }

  async function resendCode() {
    if (cooldownSeconds.value > 0 || resending.value || !email.value) return
    resending.value = true
    try {
      await sendCode(email.value)
    } catch (error) {
      options.onResendError?.(error)
      if (!isApiError(error) || !error.isForbidden) {
        notify.error(error instanceof Error ? error.message : m.auth_otp_failed())
      }
    } finally {
      resending.value = false
    }
  }

  function resetDebugOtp() {
    debugOtp.value = null
  }

  return {
    email,
    debugOtp,
    cooldownSeconds,
    resending,
    sendCode,
    resendCode,
    resetDebugOtp,
  }
}
