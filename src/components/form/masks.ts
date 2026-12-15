import { maskitoInitialCalibrationPlugin, type MaskitoOptions } from '@maskito/core'
import { maskitoNumber } from '@maskito/kit'

export type TextMaskPreset = 'integer' | 'decimal' | 'currency' | 'sku' | 'slug' | 'phone'

/**
 * 文本输入掩码配置。
 * 传入自定义 `MaskitoOptions` 时请保持引用稳定（模块常量或 `computed` 缓存），
 * 避免父组件重渲染生成新对象引用导致 `v-maskito` 反复销毁并重建实例。
 */
export type TextMaskInput = TextMaskPreset | MaskitoOptions

function withCalibration(options: MaskitoOptions): MaskitoOptions {
  return {
    ...options,
    plugins: [...(options.plugins ?? []), maskitoInitialCalibrationPlugin()],
  }
}

function collapseConsecutiveHyphens(
  value: string,
  selection: readonly [number, number],
): {
  value: string
  selection: [number, number]
} {
  let next = ''
  const [from, to] = selection
  let nextFrom = from
  let nextTo = to

  for (let i = 0; i < value.length; i += 1) {
    const ch = value[i]!
    if (ch === '-' && next.endsWith('-')) {
      if (i < from) nextFrom -= 1
      if (i < to) nextTo -= 1
      continue
    }
    next += ch
  }

  return {
    value: next,
    selection: [Math.max(0, nextFrom), Math.max(0, nextTo)],
  }
}

function createIdentifierMask(pattern: RegExp, transformCase: (value: string) => string): MaskitoOptions {
  return withCalibration({
    mask: pattern,
    preprocessors: [
      ({ elementState, data }) => ({
        elementState: {
          ...elementState,
          value: transformCase(elementState.value),
        },
        data: transformCase(data),
      }),
    ],
    postprocessors: [({ value, selection }) => collapseConsecutiveHyphens(value, selection)],
  })
}

const MASK_PRESETS: Record<TextMaskPreset, MaskitoOptions> = {
  integer: withCalibration(
    maskitoNumber({
      min: 0,
      maximumFractionDigits: 0,
      thousandSeparator: '',
    }),
  ),
  decimal: withCalibration(
    maskitoNumber({
      min: 0,
      maximumFractionDigits: 2,
      thousandSeparator: '',
    }),
  ),
  currency: withCalibration(
    maskitoNumber({
      min: 0,
      maximumFractionDigits: 2,
      thousandSeparator: ',',
    }),
  ),
  sku: createIdentifierMask(/^[A-Z0-9-]*$/, (value) => value.toUpperCase()),
  slug: createIdentifierMask(/^[a-z0-9-]*$/, (value) => value.toLowerCase()),
  phone: withCalibration({
    mask: [/\d/, /\d/, /\d/, ' ', /\d/, /\d/, /\d/, /\d/, ' ', /\d/, /\d/, /\d/, /\d/],
  }),
}

const MASK_INPUT_MODES: Partial<Record<TextMaskPreset, 'numeric' | 'decimal' | 'tel'>> = {
  integer: 'numeric',
  decimal: 'decimal',
  currency: 'decimal',
  phone: 'tel',
}

/** 将预设名称或自定义 Maskito 配置解析为稳定的 MaskitoOptions 引用（无掩码时返回 null 供 v-maskito 跳过挂载） */
export function resolveTextMask(mask: TextMaskInput | undefined): MaskitoOptions | null {
  if (!mask) return null
  if (typeof mask === 'string') {
    return Object.hasOwn(MASK_PRESETS, mask) ? MASK_PRESETS[mask] : null
  }
  return mask
}

/** 根据内置掩码类型推导移动端软键盘 inputmode */
export function resolveTextMaskInputMode(mask: TextMaskInput | undefined): 'numeric' | 'decimal' | 'tel' | undefined {
  if (typeof mask !== 'string') return undefined
  return MASK_INPUT_MODES[mask]
}
