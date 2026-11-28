import { useCallback, useEffect, useRef, useState } from 'react'
import { useDidShow, useDidHide } from '@tarojs/taro'
import { presentationApi, activePresentation, type Presentation } from '@/api/presentation'
import { getSessionVersion } from '@/utils/privateCache'
/** Page/card owns its reads. Hidden views release timers and ignore late responses. */
export function usePresentation(id: string) {
  const [data, setData] = useState<Presentation | null>(null),
    [error, setError] = useState(false),
    [busy, setBusy] = useState(false),
    [revision, refresh] = useState(0),
    [visible, setVisible] = useState(true)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      generation.current++
    }
  }, [])
  const generation = useRef(0),
    lock = useRef(false),
    current = useRef(id)
  current.current = id
  useDidShow(() => {
    setVisible(true)
    refresh(v => v + 1)
  })
  useDidHide(() => {
    generation.current++
    setVisible(false)
  })
  useEffect(() => {
    if (!id || !visible) return
    let alive = true,
      timer: ReturnType<typeof setTimeout> | undefined,
      failures = 0
    const epoch = ++generation.current,
      session = getSessionVersion()
    const load = async () => {
      try {
        const next = await presentationApi.get(id)
        if (!alive || epoch !== generation.current || session !== getSessionVersion()) return
        setData(next)
        setError(false)
        failures = 0
        if (activePresentation(next.status)) timer = setTimeout(load, 3000)
      } catch {
        if (alive && epoch === generation.current && session === getSessionVersion()) {
          setError(true)
          if (++failures <= 3) timer = setTimeout(load, failures * 3000)
        }
      }
    }
    void load()
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [id, revision, visible])
  const mutate = useCallback(
    async (action: 'revise' | 'retry' | 'cancel', input: Record<string, unknown>) => {
      if (lock.current) return false
      lock.current = true
      generation.current++
      setBusy(true)
      const session = getSessionVersion()
      try {
        const next = await presentationApi.action(id, action, input)
        if (!mounted.current || current.current !== id || session !== getSessionVersion())
          return false
        setData(next)
        setError(false)
        return true
      } catch {
        if (mounted.current && current.current === id && session === getSessionVersion())
          setError(true)
        return false
      } finally {
        lock.current = false
        if (mounted.current && current.current === id) {
          setBusy(false)
          refresh(v => v + 1)
        }
      }
    },
    [id],
  )
  return {
    data: data?.id === id ? data : null,
    error,
    busy,
    mutate,
    reload: () => refresh(v => v + 1),
  }
}
