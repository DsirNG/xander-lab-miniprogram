import type { Slide, SlideElement } from '@/api/presentation'
export const fonts = ['Noto Sans CJK SC', 'Noto Serif CJK SC', 'Noto Sans Mono CJK SC']
export function constrain(element: SlideElement, patch: Partial<SlideElement>): SlideElement {
  const next = { ...element, ...patch }
  next.width = Math.max(1, Math.min(1280, Number(next.width) || 1))
  next.height = Math.max(1, Math.min(720, Number(next.height) || 1))
  next.x = Math.max(0, Math.min(1280 - next.width, Number(next.x) || 0))
  next.y = Math.max(0, Math.min(720 - next.height, Number(next.y) || 0))
  return next
}
export type History = { past: Slide[]; present: Slide; future: Slide[] }
export function historyStep(
  state: History,
  action: { type: 'undo' | 'redo' | 'change'; slide?: Slide },
): History {
  if (action.type === 'undo')
    return state.past.length
      ? {
          past: state.past.slice(0, -1),
          present: state.past[state.past.length - 1],
          future: [state.present, ...state.future],
        }
      : state
  if (action.type === 'redo')
    return state.future.length
      ? {
          past: [...state.past, state.present],
          present: state.future[0],
          future: state.future.slice(1),
        }
      : state
  return action.slide && JSON.stringify(action.slide) !== JSON.stringify(state.present)
    ? { past: [...state.past, state.present].slice(-50), present: action.slide, future: [] }
    : state
}
export function patchElement(slide: Slide, index: number, patch: Partial<SlideElement>): Slide {
  return {
    ...slide,
    elements: slide.elements?.map((el, i) => (i === index ? constrain(el, patch) : el)),
  }
}
