import { objectPayload } from './resultCardModel'

export type AudioToolParsedResult =
  | {
      kind: 'music'
      failed: boolean
      error: string
      name: string
      instrument: string
      tempoBpm: number | null
      timeSignature: string
      estimatedKey: string
      noteCount: number | null
      measureCount: number | null
      pitchRange: string
      chordsByBar: string[]
    }
  | {
      kind: 'audio'
      failed: boolean
      error: string
      name: string
      hasSpeech: boolean
      transcript: string
      detectedLanguage: string
      durationText: string
      acousticAnalysis: string
      note: string
    }

export const isAudioTool = (tool?: string | null): boolean =>
  tool === 'read_audio' || tool === 'transcribe_music'

export function formatAudioDuration(value: unknown): string {
  const num = Number(value)
  if (!Number.isFinite(num) || num < 0) return ''
  const totalSeconds = Math.round(num)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

const cleanText = (value: unknown, maxLength = 12000): string =>
  typeof value === 'string' ? value.trim().slice(0, maxLength) : ''

const positiveCount = (value: unknown): number | null => {
  const num = Number(value)
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : null
}

export function parseAudioToolResult(tool: string, raw: unknown): AudioToolParsedResult {
  const wrapper = objectPayload(raw)
  const outer = objectPayload(wrapper.result ?? wrapper)
  const data = objectPayload(outer.data ?? outer)
  const failed =
    wrapper.ok === false ||
    outer.ok === false ||
    data.ok === false ||
    Boolean(wrapper.error || outer.error || data.error)
  const error = cleanText(wrapper.error || outer.error || data.error, 500)
  const name = cleanText(data.name, 200)

  if (tool === 'transcribe_music') {
    const pitchObj = objectPayload(data.pitchRange)
    const lowestPitch = cleanText(pitchObj.lowestPitch, 16)
    const highestPitch = cleanText(pitchObj.highestPitch, 16)
    const tempoNum = Number(data.tempoBpm)
    const chordsByBar = Array.isArray(data.chordsByBar)
      ? data.chordsByBar
          .slice(0, 64)
          .map(chord => cleanText(chord, 24))
          .filter(Boolean)
      : []

    return {
      kind: 'music',
      failed,
      error,
      name,
      instrument: cleanText(data.instrument, 32),
      tempoBpm: Number.isFinite(tempoNum) && tempoNum > 0 ? Math.round(tempoNum) : null,
      timeSignature: cleanText(data.timeSignature, 16),
      estimatedKey: cleanText(data.estimatedKey, 32),
      noteCount: positiveCount(data.noteCount),
      measureCount: positiveCount(data.measureCount),
      pitchRange:
        lowestPitch && highestPitch && lowestPitch !== highestPitch
          ? `${lowestPitch}–${highestPitch}`
          : lowestPitch || highestPitch || '',
      chordsByBar,
    }
  }

  return {
    kind: 'audio',
    failed,
    error,
    name,
    hasSpeech: data.hasSpeech === true,
    transcript: cleanText(data.transcript, 12000),
    detectedLanguage: cleanText(data.detectedLanguage, 16),
    durationText: formatAudioDuration(data.durationSec),
    acousticAnalysis: cleanText(data.acousticAnalysis, 4000),
    note: cleanText(data.note, 300),
  }
}
