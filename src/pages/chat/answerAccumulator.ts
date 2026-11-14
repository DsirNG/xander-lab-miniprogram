/** Merge immediate model previews with durable checkpoints without duplicating text. */
export function createAnswerAccumulator() {
  let visible = ''
  let durableLength = 0
  const appendAt = (offset: number, text: string) => {
    if (offset <= visible.length && offset + text.length > visible.length)
      visible += text.slice(visible.length - offset)
  }
  return {
    get value() {
      return visible
    },
    preview(offset: unknown, text: unknown) {
      if (
        typeof offset !== 'number' ||
        !Number.isSafeInteger(offset) ||
        offset < 0 ||
        typeof text !== 'string'
      )
        return
      appendAt(offset, text)
    },
    checkpoint(text: string) {
      appendAt(durableLength, text)
      durableLength += text.length
    },
    replace(text: string) {
      visible = text
      durableLength = text.length
    },
    reset() {
      visible = ''
      durableLength = 0
    },
  }
}
