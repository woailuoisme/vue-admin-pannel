import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { StepTimeline, type StepTimelineItem } from '@/components/feedback'

describe('StepTimeline', () => {
  it('renders grounded circles, continuous connectors, states (completed/active/loading/error/pending), and descriptions', () => {
    const steps: StepTimelineItem[] = [
      { key: 'upload', label: '上传文件', description: '选择本地表格', status: 'completed' },
      { key: 'mapping', label: '字段映射', status: 'loading' },
      { key: 'preview', label: '预校验预览', status: 'error' },
      { key: 'progress', label: '执行导入', status: 'pending', disabled: true },
    ]

    const wrapper = mount(StepTimeline, {
      props: {
        modelValue: 2,
        steps,
      },
    })

    expect(wrapper.text()).toContain('上传文件')
    expect(wrapper.text()).toContain('选择本地表格')
    expect(wrapper.text()).toContain('字段映射')
    expect(wrapper.text()).toContain('预校验预览')
    expect(wrapper.text()).toContain('执行导入')

    // Pending circle keeps an explicit border and background rather than floating bare text
    const pendingCircle = wrapper
      .findAll('[data-slot="stepper-indicator"], .rounded-full')
      .find((el) => el.text().includes('4'))
    expect(pendingCircle?.classes()).toContain('border-border')

    // Completed step shows check svg and highlights its outgoing separator
    const separators = wrapper.findAll('[data-slot="step-connector"]')
    expect(separators).toHaveLength(3)
    expect(separators[0]?.classes()).toContain('bg-primary')
    expect(separators[0]?.classes()).toContain('@md:h-0.5')
    expect(separators[1]?.classes()).toContain('bg-border')
    expect(separators[2]?.classes()).toContain('bg-border')

    // Error step applies destructive styling
    expect(wrapper.html()).toContain('bg-destructive')

    // Loading step renders spinner status role
    expect(wrapper.find('[role="status"]').exists()).toBe(true)

    wrapper.unmount()
  })

  it('allows clicking enabled non-current steps and blocks disabled steps', async () => {
    const onUpdate = vi.fn<(step: number | undefined) => void>()
    const steps: StepTimelineItem[] = [
      { key: 's1', label: '步骤一', status: 'completed', disabled: false },
      { key: 's2', label: '步骤二', status: 'active', disabled: false },
      { key: 's3', label: '步骤三', status: 'pending', disabled: true },
    ]

    const wrapper = mount(StepTimeline, {
      props: {
        modelValue: 2,
        steps,
        linear: false,
        'onUpdate:modelValue': onUpdate,
      },
    })

    const triggers = wrapper.findAll('button')
    expect(triggers).toHaveLength(3)
    expect(triggers[0]?.attributes('disabled')).toBeUndefined()
    expect(triggers[1]?.attributes('disabled')).toBeDefined()
    expect(triggers[2]?.attributes('disabled')).toBeDefined()

    triggers[0]!.element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
    expect(onUpdate).toHaveBeenCalledWith(1)

    onUpdate.mockClear()
    triggers[2]!.element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
    expect(onUpdate).not.toHaveBeenCalled()

    wrapper.unmount()
  })
})
