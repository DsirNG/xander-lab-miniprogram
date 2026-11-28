import { expect, it } from 'vitest'
import { constrain, historyStep, patchElement } from './model'
import type { Slide, SlideElement } from '@/api/presentation'
const element: SlideElement = { type: 'text', x: 20, y: 30, width: 500, height: 100, text: 'Title' }
const slide: Slide = {
  title: 'Product',
  layout: 'canvas',
  elements: [element],
  sources: [{ title: 'Official', url: 'https://example.com' }],
  notes: 'Notes',
}
it('bounds moved/resized elements to the slide geometry', () => {
  expect(constrain(element, { x: 2000, y: -10, width: 200, height: 900 })).toMatchObject({
    x: 1080,
    y: 0,
    width: 200,
    height: 720,
  })
})
it('keeps notes, sources and other elements during a text edit', () => {
  const next = patchElement(slide, 0, { text: 'Revised' })
  expect(next.elements?.[0].text).toBe('Revised')
  expect(next.sources).toEqual(slide.sources)
  expect(next.notes).toBe('Notes')
  expect(slide.elements?.[0].text).toBe('Title')
})
it('undo and redo preserve a saved editable scene', () => {
  const initial = { past: [], present: slide, future: [] }
  const changed = historyStep(initial, {
    type: 'change',
    slide: patchElement(slide, 0, { x: 80, text: 'Edited' }),
  })
  const undone = historyStep(changed, { type: 'undo' })
  expect(undone.present).toEqual(slide)
  expect(historyStep(undone, { type: 'redo' }).present.elements?.[0]).toMatchObject({
    x: 80,
    text: 'Edited',
  })
})
