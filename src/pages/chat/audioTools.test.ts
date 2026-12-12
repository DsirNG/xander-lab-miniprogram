import { describe, expect, it } from 'vitest'
import { formatAudioDuration, isAudioTool, parseAudioToolResult } from './audioTools'

describe('audioTools', () => {
  it('formats audio durations and identifies audio tools', () => {
    expect(isAudioTool('read_audio')).toBe(true)
    expect(isAudioTool('transcribe_music')).toBe(true)
    expect(isAudioTool('search_web')).toBe(false)
    expect(formatAudioDuration(125)).toBe('2:05')
    expect(formatAudioDuration(-1)).toBe('')
  })

  it('parses read_audio and transcribe_music results', () => {
    const audio = parseAudioToolResult('read_audio', {
      ok: true,
      result: {
        data: {
          name: 'memo.mp3',
          durationSec: 63,
          detectedLanguage: 'zh',
          hasSpeech: true,
          transcript: '你好世界',
        },
      },
    })
    expect(audio).toMatchObject({
      kind: 'audio',
      failed: false,
      name: 'memo.mp3',
      durationText: '1:03',
      transcript: '你好世界',
    })

    const music = parseAudioToolResult('transcribe_music', {
      ok: true,
      result: {
        data: {
          name: 'etude.wav',
          tempoBpm: 120.4,
          timeSignature: '4/4',
          estimatedKey: 'C major',
          measureCount: 8,
          pitchRange: { lowestPitch: 'C4', highestPitch: 'G5' },
          chordsByBar: ['C', 'G', 'Am', 'F'],
        },
      },
    })
    expect(music).toMatchObject({
      kind: 'music',
      failed: false,
      tempoBpm: 120,
      pitchRange: 'C4–G5',
      measureCount: 8,
      chordsByBar: ['C', 'G', 'Am', 'F'],
    })
  })
})
