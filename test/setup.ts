import { enableAutoUnmount } from '@vue/test-utils'
import { afterEach, vi } from 'vitest'
import { setAppLocale } from '@/locales'

function createEmptyRect(): DOMRect {
  return {
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: 0,
    height: 0,
    toJSON: () => ({}),
  } as DOMRect
}

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserverMock {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

// jsdom >= 31.2 ships its own matchMedia that never matches; override it so reduced-motion stays deterministic
if (typeof window !== 'undefined') {
  window.matchMedia = (query: string) =>
    ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList
}

if (typeof document !== 'undefined' && typeof document.getAnimations !== 'function') {
  Object.defineProperty(document, 'getAnimations', {
    value: () => [],
    configurable: true,
  })
}

if (typeof Element !== 'undefined') {
  if (typeof Element.prototype.getAnimations !== 'function') {
    Object.defineProperty(Element.prototype, 'getAnimations', {
      value: () => [],
      configurable: true,
    })
  }
  if (typeof globalThis.KeyframeEffect === 'undefined') {
    globalThis.KeyframeEffect = class KeyframeEffectMock {
      target: Element | null
      constructor(target: Element | null) {
        this.target = target
      }
      getKeyframes() {
        return []
      }
      setKeyframes() {}
      getTiming() {
        return {}
      }
      getComputedTiming() {
        return {}
      }
    } as unknown as typeof KeyframeEffect
  }
  if (typeof globalThis.Animation === 'undefined') {
    globalThis.Animation = class AnimationMock {
      playState = 'finished'
      startTime: number | null = null
      currentTime: number | null = null
      playbackRate = 1
      finished = Promise.resolve(this)
      ready = Promise.resolve(this)
      oncancel: ((this: Animation, ev: AnimationPlaybackEvent) => unknown) | null = null
      onfinish: ((this: Animation, ev: AnimationPlaybackEvent) => unknown) | null = null
      cancel() {}
      finish() {}
      pause() {}
      play() {}
      reverse() {}
      updatePlaybackRate() {}
      commitStyles() {}
      addEventListener() {}
      removeEventListener() {}
    } as unknown as typeof Animation
  }
  if (typeof Element.prototype.animate !== 'function') {
    Object.defineProperty(Element.prototype, 'animate', {
      value: () => ({
        playState: 'finished',
        finished: Promise.resolve(),
        cancel: () => {},
        finish: () => {},
        pause: () => {},
        play: () => {},
        reverse: () => {},
        addEventListener: (event: string, listener: EventListenerOrEventListenerObject) => {
          if (event === 'finish') {
            if (typeof listener === 'function') listener(new Event('finish'))
            else listener.handleEvent(new Event('finish'))
          }
        },
        removeEventListener: () => {},
      }),
      configurable: true,
    })
  }
  if (typeof Element.prototype.getClientRects !== 'function') {
    Element.prototype.getClientRects = () =>
      Object.assign([createEmptyRect()], {
        item: () => createEmptyRect(),
      }) as unknown as DOMRectList
  }
  if (typeof Element.prototype.scrollIntoView !== 'function') {
    Object.defineProperty(Element.prototype, 'scrollIntoView', {
      value: () => {},
      configurable: true,
    })
  }
}

if (typeof Range !== 'undefined') {
  if (typeof Range.prototype.getClientRects !== 'function') {
    Range.prototype.getClientRects = () =>
      Object.assign([createEmptyRect()], {
        item: () => createEmptyRect(),
      }) as unknown as DOMRectList
  }
  if (typeof Range.prototype.getBoundingClientRect !== 'function') {
    Range.prototype.getBoundingClientRect = createEmptyRect
  }
}

if (typeof SVGElement !== 'undefined') {
  const svgProto = SVGElement.prototype as SVGElement & {
    getComputedTextLength?: () => number
    getBBox?: () => DOMRect
  }
  if (typeof svgProto.getComputedTextLength !== 'function') {
    svgProto.getComputedTextLength = () => 40
  }
  if (typeof svgProto.getBBox !== 'function') {
    svgProto.getBBox = () => createEmptyRect()
  }
  if (!('transform' in svgProto)) {
    Object.defineProperty(svgProto, 'transform', {
      configurable: true,
      get() {
        return { baseVal: { consolidate: () => null } }
      },
    })
  }
}

afterEach(() => {
  vi.useRealTimers()
  if (typeof localStorage !== 'undefined') {
    localStorage.clear()
  }
  if (typeof document !== 'undefined') {
    document.body.innerHTML = ''
  }
  setAppLocale('zh-CN')
})

// Register last so it runs first (Vitest runs afterEach in reverse order): unmount before the DOM is cleared
enableAutoUnmount(afterEach)
