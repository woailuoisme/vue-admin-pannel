import { defineComponent } from 'vue'
import { FitMode } from '@unovis/ts'
import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ChordCanvas, GraphCanvas, SankeyCanvas, TreemapCanvas, type RelationNode } from '@/components/graph'
import { resolveRelationColor, unwrapRelationNode } from '@/components/graph/utils'
import type { ChartConfig } from '@/components/ui/chart'
import { clearChartTooltipCache } from '@/components/widget'
import { i18n } from '@/locales'

const capturedProps = vi.hoisted(() => ({
  singleData: null as unknown,
  sankeyProps: null as Record<string, unknown> | null,
  chordProps: null as Record<string, unknown> | null,
  treemapProps: null as Record<string, unknown> | null,
  graphEvents: null as Record<string, Record<string, (datum: unknown) => void>> | null,
  tooltipTriggers: null as Record<string, (raw: unknown, x: number | Date) => string> | null,
}))

vi.mock('@unovis/vue', () => {
  const PassThrough = defineComponent({
    props: ['data'],
    setup(props, { slots }) {
      capturedProps.singleData = props.data
      return () => slots.default?.()
    },
  })

  return {
    VisSingleContainer: PassThrough,
    VisGraph: defineComponent({
      inheritAttrs: false,
      setup(_, { attrs }) {
        capturedProps.graphEvents = (attrs.events as Record<string, Record<string, (datum: unknown) => void>>) ?? null
        return () => null
      },
    }),
    VisSankey: defineComponent({
      inheritAttrs: false,
      setup(_, { attrs }) {
        capturedProps.sankeyProps = attrs as Record<string, unknown>
        return () => null
      },
    }),
    VisChordDiagram: defineComponent({
      inheritAttrs: false,
      setup(_, { attrs }) {
        capturedProps.chordProps = attrs as Record<string, unknown>
        return () => null
      },
    }),
    VisTreemap: defineComponent({
      inheritAttrs: false,
      setup(_, { attrs }) {
        capturedProps.treemapProps = attrs as Record<string, unknown>
        return () => null
      },
    }),
    VisTooltip: defineComponent({
      inheritAttrs: false,
      setup(_, { attrs }) {
        capturedProps.tooltipTriggers =
          (attrs.triggers as Record<string, (raw: unknown, x: number | Date) => string>) ?? null
        return () => null
      },
    }),
  }
})

describe('graph components (graph/, Unovis props, immutability)', () => {
  beforeEach(() => {
    clearChartTooltipCache()
    capturedProps.singleData = null
    capturedProps.sankeyProps = null
    capturedProps.chordProps = null
    capturedProps.treemapProps = null
    capturedProps.graphEvents = null
    capturedProps.tooltipTriggers = null
  })

  afterEach(() => {
    i18n.global.locale.value = 'zh-CN'
  })

  it('clones relation data before passing to Unovis and emits clean source nodes on click', () => {
    const sourceNode: RelationNode = { id: 'svc-a', label: 'Gateway', group: 'edge', value: 42 }
    const inputData = {
      nodes: [sourceNode],
      links: [{ source: 'svc-a', target: 'svc-a', value: 1 }],
    }
    const config: ChartConfig = {
      edge: { label: 'Edge', color: 'var(--chart-1)' },
    }

    const wrapper = mount(GraphCanvas, {
      props: { data: inputData, config },
    })

    const cloned = capturedProps.singleData as typeof inputData
    expect(cloned.nodes).not.toBe(inputData.nodes)
    expect(cloned.nodes[0]).not.toBe(sourceNode)
    expect(cloned.links[0]).not.toBe(inputData.links[0])

    // Simulate Unovis mutating cloned node and firing node click
    cloned.nodes[0]!.fx = 120
    const handlerMap = Object.values(capturedProps.graphEvents ?? {})[0]
    handlerMap?.click?.({ datum: cloned.nodes[0] })

    const emitted = wrapper.emitted('nodeClick')
    expect(emitted).toHaveLength(1)
    expect(emitted?.[0]?.[0]).toBe(sourceNode)
    expect('fx' in sourceNode).toBe(false)
    wrapper.unmount()
  })

  it('passes FitMode.Wrap via labelFit prop on SankeyCanvas', () => {
    const wrapper = mount(SankeyCanvas, {
      props: {
        data: {
          nodes: [{ id: 'a', label: 'A', group: 'src' }],
          links: [],
        },
        config: { src: { label: 'Source', color: 'var(--chart-2)' } },
      },
    })

    expect(capturedProps.sankeyProps?.['label-fit'] ?? capturedProps.sankeyProps?.labelFit).toBe(FitMode.Wrap)
    wrapper.unmount()
  })

  it('colors only depth === 1 tiles on TreemapCanvas and accepts optional config + non-ASCII keys', () => {
    const wrapper = mount(TreemapCanvas, {
      props: {
        data: [
          { branch: '数码', leaf: '手机', value: 420 },
          { branch: '家居', leaf: '沙发', value: 180 },
        ],
        layers: ['branch', 'leaf'],
      },
    })

    const tileColor = (capturedProps.treemapProps?.['tile-color'] ?? capturedProps.treemapProps?.tileColor) as (
      node: unknown,
    ) => string | undefined

    expect(tileColor({ depth: 1, data: { key: '数码' } })).toBe('var(--chart-1)')
    expect(tileColor({ depth: 1, data: { key: '家居' } })).toBe('var(--chart-2)')
    expect(tileColor({ depth: 2, data: { key: '手机' } })).toBeUndefined()

    // Direct non-ASCII vs ASCII CSS var resolution
    const cfg: ChartConfig = {
      数码: { label: '数码', color: 'var(--chart-3)' },
      digital: { label: 'Digital', color: 'var(--chart-4)' },
    }
    expect(resolveRelationColor(cfg, '数码', 0)).toBe('var(--chart-3)')
    expect(resolveRelationColor(cfg, 'digital', 0)).toBe('var(--color-digital)')

    // Preserves caller config entry instead of overwriting in TreemapCanvas & unwraps grouping nodes without id
    const configWithCustomLabel: ChartConfig = {
      数码: { label: '数码精选', color: 'var(--chart-5)' },
    }
    const configuredWrapper = mount(TreemapCanvas, {
      props: {
        data: [{ branch: '数码', leaf: '手机', value: 420 }],
        layers: ['branch', 'leaf'],
        config: configWithCustomLabel,
      },
    })
    expect(configWithCustomLabel['数码']?.label).toBe('数码精选')
    expect(unwrapRelationNode({ datum: { key: '数码', depth: 1 } })).toEqual({ key: '数码', depth: 1 })
    expect(unwrapRelationNode({})).toBeNull()
    configuredWrapper.unmount()
    wrapper.unmount()
  })

  it('isolates ungrouped node tooltips without mutating config and invalidates on data or locale changes', async () => {
    const config: ChartConfig = {
      edge: { label: 'Edge', color: 'var(--chart-1)' },
    }
    const wrapper = mount(GraphCanvas, {
      props: {
        data: {
          nodes: [
            { id: 'u1', label: 'Alpha Service', value: 1200 },
            { id: 'u2', label: 'Beta Service', value: 1200 },
          ],
          links: [],
        },
        config,
      },
    })

    const trigger = Object.values(capturedProps.tooltipTriggers ?? {})[0]
    expect(trigger).toBeTypeOf('function')

    const html1 = trigger!({ datum: { id: 'u1', label: 'Alpha Service', value: 1200 } }, 0)
    const html2 = trigger!({ datum: { id: 'u2', label: 'Beta Service', value: 1200 } }, 0)

    expect(html1).toContain('Alpha Service')
    expect(html1).not.toContain('Beta Service')
    expect(html2).toContain('Beta Service')
    expect(html2).not.toContain('Alpha Service')
    expect('relation-node' in config).toBe(false)
    expect(Object.keys(config)).toEqual(['edge'])

    // Updating node label/value with same node count invalidates stale tooltip cache
    await wrapper.setProps({
      data: {
        nodes: [
          { id: 'u1', label: 'Alpha v2', value: 2500 },
          { id: 'u2', label: 'Beta Service', value: 1200 },
        ],
        links: [],
      },
    })
    const updatedTrigger = Object.values(capturedProps.tooltipTriggers ?? {})[0]
    const updatedHtml = updatedTrigger!({ datum: { id: 'u1', label: 'Alpha v2', value: 2500 } }, 0)
    expect(updatedHtml).toContain('Alpha v2')
    expect(updatedHtml).toContain('2,500')

    wrapper.unmount()
  })

  it('uses independent nodeValueKey and linkValueKey on ChordCanvas and SankeyCanvas', () => {
    const chordWrapper = mount(ChordCanvas, {
      props: {
        data: {
          nodes: [{ id: 'a', label: 'Team A', group: 'eng', score: 88 }],
          links: [{ source: 'a', target: 'a', weight: 7, score: 999 }],
        },
        config: { eng: { label: 'Engineering', color: 'var(--chart-1)' } },
        nodeValueKey: 'score',
        linkValueKey: 'weight',
      },
    })

    const chordLinkValue = (capturedProps.chordProps?.['link-value'] ?? capturedProps.chordProps?.linkValue) as (
      link: unknown,
    ) => number
    expect(chordLinkValue({ source: 'a', target: 'a', weight: 7, score: 999 })).toBe(7)
    const chordTooltip = Object.values(capturedProps.tooltipTriggers ?? {})[0]
    expect(chordTooltip!({ datum: { id: 'a' } }, 0)).toContain('88')
    chordWrapper.unmount()

    const sankeyWrapper = mount(SankeyCanvas, {
      props: {
        data: {
          nodes: [{ id: 's1', label: 'Landing', group: 'src', throughput: 450 }],
          links: [{ source: 's1', target: 's1', flow: 19, throughput: 999 }],
        },
        config: { src: { label: 'Source', color: 'var(--chart-2)' } },
        nodeValueKey: 'throughput',
        linkValueKey: 'flow',
      },
    })

    const sankeyLinkValue = (capturedProps.sankeyProps?.['link-value'] ?? capturedProps.sankeyProps?.linkValue) as (
      link: unknown,
    ) => number
    expect(sankeyLinkValue({ source: 's1', target: 's1', flow: 19, throughput: 999 })).toBe(19)
    const sankeyTooltip = Object.values(capturedProps.tooltipTriggers ?? {})[0]
    expect(sankeyTooltip!({ datum: { id: 's1' } }, 0)).toContain('450')
    sankeyWrapper.unmount()
  })

  it('keeps TreemapCanvas config immutable across same-named leaves in different branches', () => {
    const callerConfig: ChartConfig = {
      数码: { label: '数码', color: 'var(--chart-1)' },
      家居: { label: '家居', color: 'var(--chart-2)' },
    }
    const wrapper = mount(TreemapCanvas, {
      props: {
        data: [
          { branch: '数码', leaf: '其他', value: 50 },
          { branch: '家居', leaf: '其他', value: 50 },
        ],
        layers: [(row) => String(row.branch), (row) => String(row.leaf)],
        config: callerConfig,
      },
    })

    const trigger = Object.values(capturedProps.tooltipTriggers ?? {})[0]
    expect(trigger).toBeTypeOf('function')

    const digitalHtml = trigger!({ value: 50, data: { key: '其他' }, parent: { data: { key: '数码' } } }, 0)
    const homeHtml = trigger!({ value: 50, data: { key: '其他' }, parent: { data: { key: '家居' } } }, 0)

    expect(digitalHtml).toContain('var(--chart-1)')
    expect(homeHtml).toContain('var(--chart-2)')
    expect('其他' in callerConfig).toBe(false)
    wrapper.unmount()
  })
})
