import { View } from '@tarojs/components'
import { useLayoutEffect, useRef, type ComponentProps } from 'react'
import { useDrawerDrag } from '@/store/drawerDrag'
import { getDrawerTravel } from '@/utils/drawerGeometry'
import { sidebarMotion, surfaceRadius } from '@/utils/drawerMotion'

type MotionNode = {
  style: { setProperty: (name: string, value: string) => void; removeProperty: (name: string) => unknown }
  classList: { add: (name: string) => void; remove: (name: string) => void }
}

/**
 * Subscribes a node to the live drag offset. Drag updates write inline styles
 * directly (no React render per touch event); releasing removes them so the
 * CSS class state takes over and transitions to its settled position.
 *
 * The subscription intentionally stays mounted across className/style updates
 * so calling `reveal()` mid-drag never tears down the active drag state.
 */
function useDrawerMotion(apply: (node: MotionNode, offset: number) => void, clear: string[]) {
  const node = useRef<MotionNode | null>(null)
  const applyRef = useRef(apply)
  applyRef.current = apply
  const clearRef = useRef(clear)
  clearRef.current = clear

  useLayoutEffect(() => {
    let dragging = false
    const update = (offset: number | null) => {
      const element = node.current
      if (!element) return
      if (offset !== null) {
        if (!dragging) {
          element.classList.add('is-drawer-dragging')
          element.style.setProperty('transition', 'none')
        }
        applyRef.current(element, offset)
      } else if (dragging) {
        element.classList.remove('is-drawer-dragging')
        element.style.removeProperty('transition')
        for (const name of clearRef.current) element.style.removeProperty(name)
      }
      dragging = offset !== null
    }
    update(useDrawerDrag.getState().offset)
    return useDrawerDrag.subscribe((state, previous) => {
      if (state.offset !== previous.offset) update(state.offset)
    })
  }, [])

  return (element: unknown) => {
    node.current = element as MotionNode | null
    const offset = useDrawerDrag.getState().offset
    if (node.current && offset !== null) {
      node.current.classList.add('is-drawer-dragging')
      node.current.style.setProperty('transition', 'none')
      applyRef.current(node.current, offset)
    }
  }
}

/** The sliding surface: follows the finger and rounds its left corners like the WeChat build. */
export function DrawerMotionView({
  className = '',
  style,
  rounded = false,
  ...props
}: ComponentProps<typeof View> & { rounded?: boolean }) {
  const ref = useDrawerMotion(
    (element, offset) => {
      element.style.setProperty('transform', `translate3d(${offset}px, 0, 0)`)
      if (rounded) {
        const radius = surfaceRadius(offset)
        element.style.setProperty('border-top-left-radius', radius)
        element.style.setProperty('border-bottom-left-radius', radius)
      }
    },
    ['transform', 'border-top-left-radius', 'border-bottom-left-radius'],
  )
  return <View {...props} ref={ref} className={className} style={style} />
}

/** The sidebar revealed underneath: fades in and grows slightly as the surface slides away. */
export function DrawerSidebarMotionView({ className = '', style, ...props }: ComponentProps<typeof View>) {
  const ref = useDrawerMotion(
    (element, offset) => {
      const motion = sidebarMotion(offset, getDrawerTravel())
      element.style.setProperty('opacity', motion.opacity)
      element.style.setProperty('transform', motion.transform)
    },
    ['opacity', 'transform'],
  )
  return <View {...props} ref={ref} className={className} style={style} />
}
