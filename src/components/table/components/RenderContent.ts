import { defineComponent, type PropType, type VNodeChild } from 'vue'

export const RenderContent = defineComponent({
  name: 'RenderContent',
  props: {
    content: {
      type: [String, Number, Boolean, Object, Array, Function] as PropType<VNodeChild>,
      default: null,
    },
  },
  setup(props) {
    return () =>
      typeof props.content === 'function' ? (props.content as () => VNodeChild)() : props.content
  },
})
