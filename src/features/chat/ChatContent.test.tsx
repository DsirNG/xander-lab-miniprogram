import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AgentStreamEvent } from '@/api/agentSocket'
const state = vi.hoisted(() => ({
  values: [] as any[],
  refs: [] as any[],
  cursor: 0,
  refCursor: 0,
  get: vi.fn(),
  send: vi.fn(),
  cancel: vi.fn(),
  mark: vi.fn(),
  list: vi.fn(),
  replay: vi.fn(),
  panel: null as any,
  scrollRevision: '',
}))
vi.mock('react', async original => ({
  ...(await original<typeof import('react')>()),
  useState: (initial: any) => {
    const index = state.cursor++
    if (!(index in state.values))
      state.values[index] = typeof initial === 'function' ? initial() : initial
    return [
      state.values[index],
      (value: any) => {
        state.values[index] = typeof value === 'function' ? value(state.values[index]) : value
      },
    ]
  },
  useRef: (initial: any) => {
    const index = state.refCursor++
    return state.refs[index] ?? (state.refs[index] = { current: initial })
  },
  useCallback: (callback: any) => callback,
  useMemo: (callback: any) => callback(),
  useEffect: () => {},
}))
vi.mock('@tarojs/components', () => ({
  Image: 'image',
  ScrollView: 'scroll',
  Text: 'text',
  View: 'view',
}))
vi.mock('@tarojs/taro', () => ({
  default: {
    getStorageSync: () => null,
    getWindowInfo: () => ({}),
    removeStorageSync: vi.fn(),
    showToast: vi.fn(),
  },
}))
vi.mock('@/api/agent', () => ({
  agentApi: {
    getConversation: state.get,
    sendMessageStream: state.send,
    cancel: state.cancel,
    markRead: state.mark,
    listConversationPage: state.list,
  },
}))
vi.mock('@/api/agentReplay', () => ({ connectAgentReplay: state.replay }))
vi.mock('@/api/http', () => ({
  API_ORIGIN: 'https://api.test',
  tokenStorage: { getAccessToken: () => 'test-token' },
}))
vi.mock('@/hooks/useChatScroll', () => ({
  useChatScroll: (_id: unknown, _ready: unknown, revision: string) => {
    state.scrollRevision = revision
    return { followLatest: vi.fn(), scrollToBottom: vi.fn() }
  },
}))
vi.mock('@/hooks/usePanelActive', () => ({
  usePanelActive: (_active: any, handlers: any) => {
    state.panel = handlers
  },
}))
vi.mock('@/hooks/useDrawerGesture', () => ({
  useDrawerGesture: () => ({ suppressClick: () => false }),
}))
vi.mock('@/store/chatKeyboard', () => ({
  useChatKeyboard: Object.assign((selector: any) => selector({ height: 0 }), {
    getState: () => ({ setHeight: vi.fn() }),
  }),
}))
vi.mock('@/store/drawerDrag', () => ({
  useDrawerDrag: { getState: () => ({ setOffset: vi.fn() }) },
}))
vi.mock('@/store/user', () => ({
  ensureLogin: () => true,
  useUserStore: (selector: any) => selector({ user: { id: 1 }, loaded: true, refresh: vi.fn() }),
}))
vi.mock('@/utils/privateCache', () => ({
  getSessionVersion: () => 1,
  privateCacheKeys: { activeChat: 'active' },
  writePrivateCache: vi.fn(),
}))
vi.mock('@/utils/actionSheet', () => ({ showThemedActionSheet: vi.fn() }))
vi.mock('@/utils/chatImageCache', () => ({ loadChatImage: vi.fn() }))
vi.mock('@/i18n', () => ({ useLocale: () => 'en', t: (key: string) => key }))
vi.mock('@/pages/chat/components/ReplyActions', () => ({ ReplyActions: 'reply-actions' }))
vi.mock('@/pages/chat/components/ChatImage', () => ({ ChatImage: 'generated-image' }))
vi.mock('@/pages/chat/components/ChatComposer', () => ({ ChatComposer: 'composer' }))
vi.mock('@/pages/chat/components/ChatDrawer', () => ({ ChatDrawer: 'drawer' }))
vi.mock('@/pages/chat/components/InteractiveCards', () => ({
  ApprovalCards: 'approvals',
  PlanStepsCard: 'plan',
  QuizCard: 'quiz',
  ResultCard: 'result',
  normalizeQuiz: () => null,
}))
vi.mock('@/pages/chat/components/ArtifactFiles', () => ({
  ArtifactFiles: 'artifact',
  parseArtifact: () => null,
}))
vi.mock('@/components/NativeChatDrawer', () => ({ NativeChatDrawer: 'native-drawer' }))
vi.mock('@/components/ChatKeyboardClearance', () => ({ ChatKeyboardClearance: 'keyboard' }))
vi.mock('@/components/DrawerMotionView', () => ({ DrawerMotionView: 'motion' }))
vi.mock('@/components/Skeleton', () => ({ Skeleton: 'skeleton' }))
vi.mock('@/components/Markdown', () => ({ Markdown: 'markdown' }))
vi.mock('@/components/NavBar', () => ({ NavBar: 'navbar' }))
vi.mock('@/components/Icon', () => ({ Icon: 'icon' }))
vi.mock('@/pages/chat/components/ConversationContextSheet', () => ({ ConversationContextSheet: 'context-sheet' }))
import { showThemedActionSheet } from '@/utils/actionSheet'
import { ChatContent } from './ChatContent'
function nodes(tree: any): any[] {
  if (Array.isArray(tree)) return tree.flatMap(nodes)
  if (!tree || typeof tree !== 'object') return []
  return [tree, ...nodes(tree.props?.children), ...nodes(tree.props?.sidebar)]
}
function render() {
  state.cursor = 0
  state.refCursor = 0
  return ChatContent({ panelActive: true, onDrawerPhaseChange: vi.fn() })
}
function component(type: string) {
  const node = nodes(render()).find(node => node.type === type)
  if (!node) throw Error('Missing ' + type)
  return node.props
}
const snapshot = (version = 1, status = 'ready', messages: any[] = []) => ({
  conversation: { id: 7, title: 'Chat', runVersion: version, status },
  messages,
})
async function open() {
  state.get.mockResolvedValue(snapshot())
  await component('drawer').onSelect(7)
}
beforeEach(() => {
  vi.useFakeTimers()
  state.values = []
  state.refs = []
  state.cursor = 0
  state.refCursor = 0
  for (const mock of [state.get, state.send, state.cancel, state.mark, state.list, state.replay])
    mock.mockReset()
  state.mark.mockResolvedValue({})
  state.list.mockResolvedValue({ items: [] })
  state.cancel.mockResolvedValue({})
  state.replay.mockReturnValue(vi.fn())
})
afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
})
it('restores a failed message into the composer after transport recovery rejects without throwing', async () => {
  await open()
  state.send.mockImplementation(() => ({
    done: Promise.reject(new Error('offline')),
    close: vi.fn(),
  }))
  expect(await component('composer').onSubmit('Keep this draft')).toBe(false)
  expect(component('composer').value).toBe('Keep this draft')
  expect(state.send).toHaveBeenCalledTimes(1)
})
it('does not reconcile an old snapshot when stop is clicked before the new run is acknowledged', async () => {
  await open()
  let event!: (value: AgentStreamEvent) => void
  state.send.mockImplementation((_id, _content, _files, callback) => {
    event = callback
    return { done: new Promise(() => {}), close: vi.fn() }
  })
  const sent = component('composer').onSubmit('New request')
  expect(component('composer').running).toBe(true)
  await component('composer').onStop()
  expect(state.get).toHaveBeenCalledTimes(1)
  expect(component('composer').running).toBe(true)
  event({ event: 'accepted', data: { runVersion: 2 } })
  expect(await sent).toBe(true)
  expect(state.cancel).toHaveBeenCalledTimes(1)
  expect(state.cancel).toHaveBeenCalledWith(7, 2)
})
it('locks sends until the terminal snapshot is applied', async () => {
  await open()
  let event!: (value: AgentStreamEvent) => void
  state.send.mockImplementation((_id, _content, _files, callback) => {
    event = callback
    return { done: new Promise(() => {}), close: vi.fn() }
  })
  const sent = component('composer').onSubmit('First request')
  event({ event: 'accepted', data: { runVersion: 2 } })
  await sent
  let finish!: (value: any) => void
  state.get.mockImplementation(
    () =>
      new Promise(resolve => {
        finish = resolve
      }),
  )
  event({ event: 'complete', data: { status: 'ready' } })
  expect(component('composer').disabled).toBe(true)
  expect(await component('composer').onSubmit('Too early')).toBe(false)
  expect(state.send).toHaveBeenCalledTimes(1)
  finish(snapshot(2))
  await Promise.resolve()
  await Promise.resolve()
  expect(component('composer').disabled).toBe(false)
})

it('preserves a pending stop when the acknowledgement is lost and recovery finds the new run', async () => {
  await open()
  let fail!: (error: Error) => void
  state.send.mockImplementation(() => ({
    done: new Promise((_resolve, reject) => {
      fail = reject
    }),
    close: vi.fn(),
  }))
  const sent = component('composer').onSubmit('Cancel this request')
  await component('composer').onStop()
  const recovered = snapshot(2, 'running', [{ role: 'user', content: 'Cancel this request' }])
  state.get.mockResolvedValue({
    ...recovered,
    conversation: { ...recovered.conversation, clientTurnId: state.send.mock.calls[0][4].clientTurnId },
  })
  fail(new Error('connection lost'))
  expect(await sent).toBe(true)
  await Promise.resolve()
  expect(state.cancel).toHaveBeenCalledTimes(1)
  expect(state.cancel).toHaveBeenCalledWith(7, 2)
  expect(state.send).toHaveBeenCalledTimes(1)
})

it('does not stop a newer submission with identical text after a lost acknowledgement', async () => {
  await open()
  let fail!: (error: Error) => void
  state.send.mockImplementation(() => ({
    done: new Promise((_resolve, reject) => { fail = reject }),
    close: vi.fn(),
  }))
  const sent = component('composer').onSubmit('Repeat')
  await component('composer').onStop()
  const other = snapshot(3, 'running', [{ role: 'user', content: 'Repeat' }])
  state.get.mockResolvedValue({
    ...other,
    conversation: { ...other.conversation, clientTurnId: 'turn_different_12345' },
  })
  fail(new Error('connection lost'))
  expect(await sent).toBe(false)
  expect(state.cancel).not.toHaveBeenCalled()
})

it('remeasures scrolling when an existing plan changes while thinking', async () => {
  await open()
  let event!: (value: AgentStreamEvent) => void
  state.send.mockImplementation((_id, _content, _files, callback) => {
    event = callback
    return { done: new Promise(() => {}), close: vi.fn() }
  })
  const sent = component('composer').onSubmit('Write and save a draft')
  event({ event: 'accepted', data: { runVersion: 2 } })
  await sent
  event({ event: 'plan', data: [{ title: 'Write', status: 'IN_PROGRESS' }] })
  render()
  const previous = state.scrollRevision
  event({
    event: 'plan',
    data: [
      { title: 'Write', status: 'DONE' },
      { title: 'Save', status: 'IN_PROGRESS', note: 'Saving the draft' },
    ],
  })
  render()
  expect(state.scrollRevision).not.toBe(previous)
})

it('opens context on demand for the active chat without sending a message', async () => {
  await open()
  expect(nodes(render()).some(node => node.type === 'context-sheet')).toBe(false)
  vi.mocked(showThemedActionSheet).mockResolvedValueOnce({ tapIndex: 3, errMsg: 'showActionSheet:ok' })
  await component('composer').onAddAttachment()
  expect(showThemedActionSheet).toHaveBeenCalledWith(expect.objectContaining({
    itemList: expect.arrayContaining(['chat.contextTitle']),
  }))
  expect(component('context-sheet').conversationId).toBe(7)
  component('context-sheet').onClose()
  expect(nodes(render()).some(node => node.type === 'context-sheet')).toBe(false)
  expect(state.send).not.toHaveBeenCalled()
})
