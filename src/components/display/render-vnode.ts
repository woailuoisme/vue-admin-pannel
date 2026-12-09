import { defineComponent, type PropType, type VNodeChild } from 'vue'

/**
 * 轻量函数式 VNode 渲染桥接组件：统一渲染回调或 VNodeChild。
 */
export const RenderVNode = defineComponent({
  name: 'RenderVNode',
  props: {
    vnode: {
      type: null as unknown as PropType<(() => VNodeChild) | VNodeChild>,
      required: true,
    },
  },
  setup(props) {
    return () => (typeof props.vnode === 'function' ? props.vnode() : props.vnode)
  },
})
