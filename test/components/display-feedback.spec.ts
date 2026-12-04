import { defineComponent } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { afterEach, describe, expect, it } from 'vitest'
import {
  ImageGallery,
  SparklineChart,
  TagList,
  presentProgressValue,
  presentRatingValue,
  presentSparklineValue,
  presentTextValue,
} from '@/components/display'
import { TopProgressBar } from '@/components/feedback'
import { i18n } from '@/locales'

describe('Display & Feedback fixes', () => {
  afterEach(() => {
    i18n.global.locale.value = 'zh-CN'
  })

  it('mounts TopProgressBar safely when Vue Router is not installed', () => {
    const queryClient = new QueryClient()
    const wrapper = mount(TopProgressBar, {
      global: {
        plugins: [[VueQueryPlugin, { queryClient }]],
      },
    })
    expect(wrapper.exists()).toBe(true)
    wrapper.unmount()
  })

  it('renders localized aria-label on TagList overflow trigger', () => {
    const wrapper = mount(TagList, {
      props: {
        items: ['alpha', 'beta', 'gamma'],
        limit: 1,
      },
      global: { plugins: [i18n] },
    })
    const btn = wrapper.find('button')
    expect(btn.attributes('aria-label')).toBe(i18n.global.t('display.moreTags', { count: 2 }))
    wrapper.unmount()
  })

  it('resets ImageGallery stageError on reopen and clamps activeIndex when items shrink', async () => {
    const wrapper = mount(ImageGallery, {
      props: {
        multiple: true,
        items: [
          { src: 'https://example.com/1.png', alt: 'One' },
          { src: 'https://example.com/2.png', alt: 'Two' },
          { src: 'https://example.com/3.png', alt: 'Three' },
        ],
      },
      attachTo: document.body,
      global: { plugins: [i18n] },
    })

    const thumbs = wrapper.findAll('button[type="button"]')
    await thumbs[2]!.trigger('click')
    await flushPromises()
    expect(document.body.textContent).toContain('3 / 3')

    // Trigger image error in lightbox stage, close, then reopen the same index
    const img = document.body.querySelector('[data-slot="dialog-content"] img[alt="Three"]') as HTMLImageElement
    expect(img).toBeTruthy()
    img.dispatchEvent(new Event('error'))
    await flushPromises()
    expect(document.body.textContent).toContain(i18n.global.t('table.image.brokenImage'))

    // Shrink items while activeIndex === 2 -> clamps to 0 (1 / 1)
    await wrapper.setProps({
      items: [{ src: 'https://example.com/1.png', alt: 'One' }],
    })
    await flushPromises()
    expect(document.body.querySelector('[data-slot="dialog-content"] img[alt="One"]')).toBeTruthy()

    // Reopen same broken image resets stageError
    const firstImg = document.body.querySelector('[data-slot="dialog-content"] img[alt="One"]') as HTMLImageElement
    firstImg.dispatchEvent(new Event('error'))
    await flushPromises()
    expect(document.body.textContent).toContain(i18n.global.t('table.image.brokenImage'))

    const closeBtn = document.body.querySelector('[data-slot="dialog-close"]') as HTMLButtonElement | null
    closeBtn?.click()
    await flushPromises()

    await wrapper.find('button[type="button"]').trigger('click')
    await flushPromises()
    expect(document.body.querySelector('[data-slot="dialog-content"] img[alt="One"]')).toBeTruthy()
    wrapper.unmount()
  })

  it('matches SparklineChart delta text color with line tone', () => {
    const successWrapper = mount(SparklineChart, {
      props: { values: [10, 20], showDelta: true, tone: 'success' },
    })
    expect(successWrapper.find('.text-chart-2').exists()).toBe(true)
    successWrapper.unmount()

    const warningWrapper = mount(SparklineChart, {
      props: { values: [10, 20], showDelta: true, tone: 'warning' },
    })
    expect(warningWrapper.find('.text-chart-1').exists()).toBe(true)
    warningWrapper.unmount()
  })

  it('filters invalid array items, unifies compact progress warning, and provides rating sr-only text', () => {
    const textResult = presentTextValue([null, undefined, '', 'tag-1'])
    expect(textResult.isEmpty).toBe(false)
    expect(textResult.copyValue).toBe('tag-1')

    const emptyTextResult = presentTextValue([null, undefined, ''])
    expect(emptyTextResult.isEmpty).toBe(true)

    expect(presentSparklineValue([NaN, Infinity, null, '']).isEmpty).toBe(true)
    expect(presentSparklineValue([10, 'abc', 20]).isEmpty).toBe(false)

    const Host = defineComponent({
      setup() {
        const progress = presentProgressValue(5, { max: 100, lowThreshold: 10, compact: true })
        const rating = presentRatingValue(4.2, { max: 5, showValue: false })
        return () => [progress.node, rating.node]
      },
    })
    const wrapper = mount(Host, { global: { plugins: [i18n] } })
    const progressEl = wrapper.find('[data-slot="progress"]')
    expect(progressEl.classes()).toContain('**:data-[slot=progress-indicator]:bg-destructive')
    expect(wrapper.find('.text-destructive').exists()).toBe(true)
    expect(wrapper.find('.sr-only').text()).toBe(i18n.global.t('display.ratingAria', { value: '4.2', max: 5 }))
    wrapper.unmount()
  })
})
