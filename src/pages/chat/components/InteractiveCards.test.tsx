import { beforeEach, expect, it, vi } from 'vitest'
import type { ReactElement } from 'react'

const state = vi.hoisted(() => ({
  values: [] as any[],
  refs: [] as any[],
  cursor: 0,
  refCursor: 0,
  effects: [] as (() => unknown)[],
  session: 1,
  list: vi.fn(),
  decide: vi.fn(),
  download: vi.fn(),
  open: vi.fn(),
  share: vi.fn(),
  copy: vi.fn(),
  navigate: vi.fn(),
  request: vi.fn(),
  toast: vi.fn(),
  getLocation: vi.fn(),
}))
vi.mock('react', async original => {
  const react = await original<typeof import('react')>()
  return {
    ...react,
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
    useEffect: (effect: () => unknown) => {
      state.effects.push(effect)
    },
  }
})
vi.mock('@tarojs/components', () => ({ View: 'div', Text: 'span', Textarea: 'textarea', Image: 'img' }))
vi.mock('@tarojs/taro', () => ({
  default: {
    navigateTo: state.navigate,
    downloadFile: state.download,
    openDocument: state.open,
    shareFileMessage: state.share,
    setClipboardData: state.copy,
    showToast: state.toast,
    getLocation: state.getLocation,
    env: { USER_DATA_PATH: '/tmp' },
  },
}))
vi.mock('@/components/ui/Button', () => ({ Button: 'button' }))
vi.mock('@/components/Markdown', () => ({ Markdown: 'article' }))
vi.mock('@/i18n', () => ({
  t: (key: string, params: unknown) => (params ? `${key}:${JSON.stringify(params)}` : key),
  useLocale: () => 'en',
}))
vi.mock('@/utils/privateCache', () => ({ getSessionVersion: () => state.session }))
vi.mock('@/api/agent', () => ({
  agentApi: { listApprovals: state.list, decideApproval: state.decide },
}))
vi.mock('@/api/http', () => ({ request: state.request }))

import {
  ApprovalCards,
  PlanStepsCard,
  QuizCard,
  ResultCard,
  normalizeQuiz,
} from './InteractiveCards'
import { ArtifactFiles, parseArtifact } from './ArtifactFiles'

function render(callback: () => ReactElement | null) {
  state.cursor = 0
  state.refCursor = 0
  state.effects = []
  return callback()
}
function nodes(tree: any): any[] {
  if (Array.isArray(tree)) return tree.flatMap(nodes)
  if (!tree || typeof tree !== 'object') return []
  return [tree, ...nodes(tree.props?.children)]
}
function text(value: any): string {
  if (Array.isArray(value)) return value.map(text).join('')
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (value && typeof value === 'object' && 'props' in value) return text(value.props?.children)
  return ''
}
function button(tree: ReactElement | null, key: string) {
  const node = nodes(tree).find(node => node.type === 'button' && text(node.props.children) === key)
  expect(node, key).toBeTruthy()
  return node.props
}
beforeEach(() => {
  state.values = []
  state.refs = []
  state.cursor = 0
  state.refCursor = 0
  state.effects = []
  state.session = 1
  vi.clearAllMocks()
})

it('keeps single, multiple and text answers through paging and submits once', async () => {
  const onSubmit = vi.fn().mockResolvedValue(true)
  const value = {
    id: 'quiz-7',
    questions: [
      { id: 'a', prompt: 'Single', type: 'single', options: ['A', 'B'] },
      { id: 'b', prompt: 'Multiple', type: 'multiple', options: ['X', 'Y'] },
      { id: 'c', prompt: 'Text', type: 'text' },
    ],
  }
  const view = () => render(() => QuizCard({ value, onSubmit, disabled: false }))
  let tree = view()
  button(tree, 'A').onClick()
  button(tree, 'agentCards.next').onClick()
  tree = view()
  button(tree, 'X').onClick()
  tree = view()
  button(tree, 'Y').onClick()
  button(tree, 'agentCards.next').onClick()
  tree = view()
  nodes(tree)
    .find(node => node.type === 'textarea')
    .props.onInput({ detail: { value: 'Answer' } })
  tree = view()
  const submit = button(tree, 'agentCards.submit')
  await Promise.all([submit.onClick(), submit.onClick()])
  expect(onSubmit).toHaveBeenCalledTimes(1)
  expect(onSubmit).toHaveBeenCalledWith({
    type: 'submit_quiz',
    quiz_id: 'quiz-7',
    answers: [
      { question_id: 'a', answer: 'A' },
      { question_id: 'b', answer: ['X', 'Y'] },
      { question_id: 'c', answer: 'Answer' },
    ],
  })
  expect(button(view(), 'agentCards.submitted').disabled).toBe(true)
})

it('keeps failed quiz submissions editable and locks historical submissions', async () => {
  const value = { id: 'q', questions: [{ id: 'a', prompt: 'Question', type: 'text' }] }
  const onSubmit = vi.fn().mockResolvedValue(false)
  const view = (answered = false) =>
    render(() => QuizCard({ value, onSubmit, disabled: false, answered }))
  await button(view(), 'agentCards.submit').onClick()
  expect(button(view(), 'agentCards.submit').disabled).toBe(false)
  expect(button(view(true), 'agentCards.submitted').disabled).toBe(true)
  expect(normalizeQuiz({ questions: [null] })).toBeNull()
})

it('routes plan actions to the chat and recovers the action button after failure', async () => {
  const onPrompt = vi.fn().mockResolvedValue(false)
  const view = () =>
    render(() =>
      ResultCard({
        tool: 'query_plans',
        result: { plans: [{ id: 9, title: 'Plan', status: 'ACTIVE' }] },
        onPrompt,
        disabled: false,
      }),
    )
  const action = button(view(), 'agentCards.actions.pausePlan')
  await Promise.all([action.onClick(), action.onClick()])
  expect(onPrompt).toHaveBeenCalledTimes(1)
  expect(onPrompt.mock.calls[0][0]).toContain('9')
  expect(button(view(), 'agentCards.actions.pausePlan').disabled).toBe(false)
})

it('loads pending approvals and makes the decision once before refreshing', async () => {
  const approval = {
    id: 4,
    conversationId: 7,
    runVersion: 1,
    toolName: 'schedule_plan',
    status: 'PENDING',
  }
  state.list.mockResolvedValue([approval])
  state.decide.mockResolvedValue({ ...approval, status: 'APPROVED' })
  const refresh = vi.fn().mockResolvedValue(undefined)
  const view = () =>
    render(() =>
      ApprovalCards({
        conversationId: 7,
        version: 1,
        status: 'awaiting_approval',
        onRefresh: refresh,
      }),
    )
  view()
  state.effects[0]()
  await vi.waitFor(() => expect(state.values[0]).toHaveLength(1))
  const action = button(view(), 'agentCards.approve')
  await Promise.all([action.onClick(), action.onClick()])
  expect(state.decide).toHaveBeenCalledTimes(1)
  expect(state.decide).toHaveBeenCalledWith(7, 4, true, undefined)
  expect(refresh).toHaveBeenCalledTimes(1)
})

it('exposes every delivered file and opens real remote PDF bytes', async () => {
  const artifact = parseArtifact({
    kind: 'artifact',
    content: JSON.stringify({
      files: [
        { path: 'a.txt', content: 'First' },
        { path: 'b.pdf', content: '', url: 'https://files.test/b.pdf' },
      ],
    }),
  })!
  const view = () => render(() => ArtifactFiles({ artifact }))
  button(view(), 'b.pdf').onClick()
  state.download.mockResolvedValue({ statusCode: 200, tempFilePath: '/tmp/real.pdf' })
  await button(view(), 'agentCards.open').onClick()
  expect(state.download).toHaveBeenCalledWith({ url: 'https://files.test/b.pdf' })
  expect(state.open).toHaveBeenCalledWith({
    filePath: '/tmp/real.pdf',
    fileType: 'pdf',
    showMenu: true,
  })
  expect(parseArtifact({ kind: 'artifact', content: '{bad' })).toBeNull()
})

it('restores submitted text answers after a snapshot reload', () => {
  const tree = render(() =>
    QuizCard({
      disabled: false,
      onSubmit: async () => true,
      value: {
        id: 'persisted',
        questions: [{ id: 'a', prompt: 'Explain closures', type: 'text' }],
      },
      answered: true,
      submission: {
        type: 'submit_quiz',
        quiz_id: 'persisted',
        answers: [{ question_id: 'a', answer: 'Retained answer' }],
      },
    }),
  )
  const input = nodes(tree).find(node => node.type === 'textarea')
  expect(input.props.value).toBe('Retained answer')
  expect(input.props.disabled).toBe(true)
})

it('keeps memory storage identifiers and operations out of the card summary', () => {
  const tree = render(() =>
    ResultCard({
      tool: 'remember',
      result: { ok: true, action: 'upsert', memoryKey: 'technical-explanation-order' },
      onPrompt: vi.fn(),
      disabled: false,
    }),
  )
  const visible = nodes(tree)
    .map(node => text(node.props?.children))
    .join(' ')
  expect(visible).not.toContain('technical-explanation-order')
  expect(visible).not.toContain('upsert')
  expect(visible).toContain('agentCards.memory')
})

it('renders persisted plan arrays with completed and active markers', () => {
  const tree = render(() =>
    PlanStepsCard({
      value: JSON.stringify([
        { title: 'Write', status: 'DONE' },
        { title: 'Save', status: 'IN_PROGRESS' },
      ]),
    }),
  )
  const elements = nodes(tree)
  expect(
    elements.find(node => node.props?.className === 'interactive-plan-step is-done'),
  ).toBeTruthy()
  expect(
    elements.find(node => node.props?.className === 'interactive-plan-step is-in_progress'),
  ).toBeTruthy()
  expect(elements.some(node => text(node.props?.children).includes('Write'))).toBe(true)
})

it('shows rejected and failed approvals accurately, preserving review arguments and errors', async () => {
  state.list.mockResolvedValue([
    {
      id: 4,
      conversationId: 7,
      runVersion: 1,
      toolName: 'publish_post',
      status: 'FAILED',
      summary: { args: { postId: 128 } },
      errorMessage: 'Publication failed',
    },
    { id: 5, conversationId: 7, runVersion: 1, toolName: 'publish_post', status: 'REJECTED' },
  ])
  const view = () =>
    render(() =>
      ApprovalCards({ conversationId: 7, version: 1, status: 'ready', onRefresh: vi.fn() }),
    )
  view()
  state.effects[0]()
  await vi.waitFor(() => expect(state.values[0]).toHaveLength(2))
  const tree = view()
  const visible = nodes(tree)
    .map(node => text(node.props?.children))
    .join(' ')
  expect(visible).toContain('FAILED')
  expect(visible).not.toContain('agentCards.completed')
  expect(visible).toContain('REJECTED')
  expect(visible).toContain('Publication failed')
  expect(visible).toContain('128')
  expect(
    nodes(tree).some(
      node => node.type === 'button' && text(node.props.children) === 'agentCards.approve',
    ),
  ).toBe(false)
})

// 暂不启用小程序文章发布、内容计划与背诵跳转路由
// it.each([
//   ['query_posts', { posts: [{ id: 12, title: 'Post' }] }, 'openPost', '/pages/publish/index?id=12'],
//   [
//     'query_plans',
//     { plans: [{ id: 13, title: 'Plan', status: 'ACTIVE' }] },
//     'openPlan',
//     '/pages/plan-detail/index?id=13',
//   ],
//   [
//     'query_knowledge',
//     { items: [{ id: 14, title: 'Knowledge' }] },
//     'openKnowledge',
//     '/pages/recitation-practice/index?id=14',
//   ],
// ])('opens the real resource for %s', async (tool, result, action, url) => {
//   const tree = render(() => ResultCard({ tool, result, onPrompt: vi.fn(), disabled: false }))
//   await button(tree, 'agentCards.actions.' + action).onClick()
//   expect(state.navigate).toHaveBeenCalledWith({ url })
// })

it('reads generated article content for the requested task and shows it inside the card', async () => {
  state.request.mockResolvedValue({
    task: { title: 'Generated article' },
    versions: [{ content: 'Real persisted article' }],
  })
  const view = () =>
    render(() =>
      ResultCard({
        tool: 'blog_generate',
        result: { taskId: 12 },
        onPrompt: vi.fn(),
        disabled: false,
      }),
    )
  const action = button(view(), 'agentCards.actions.openArticle')
  await Promise.all([action.onClick(), action.onClick()])
  expect(state.request).toHaveBeenCalledTimes(1)
  expect(state.request).toHaveBeenCalledWith('/api/blog-agent/tasks/12')
  expect(nodes(view()).find(node => node.type === 'article')?.props.content).toBe(
    'Real persisted article',
  )
})

it('keeps failed downloads retryable and never opens failed response bytes', async () => {
  const artifact = {
    files: [{ path: 'guide.pdf', content: '', url: 'https://files.test/guide.pdf' }],
  }
  const view = () => render(() => ArtifactFiles({ artifact }))
  state.download
    .mockResolvedValueOnce({ statusCode: 403 })
    .mockResolvedValueOnce({ statusCode: 200, tempFilePath: '/tmp/guide.pdf' })
  await button(view(), 'agentCards.open').onClick()
  expect(state.open).not.toHaveBeenCalled()
  expect(button(view(), 'agentCards.open').disabled).toBe(false)
  expect(nodes(view()).some(node => text(node.props?.children) === 'agentCards.fileFailed')).toBe(
    true,
  )
  await button(view(), 'agentCards.open').onClick()
  expect(state.open).toHaveBeenCalledWith({
    filePath: '/tmp/guide.pdf',
    fileType: 'pdf',
    showMenu: true,
  })
})

it('does not offer a fake Word download for text carrying a document extension', () => {
  const tree = render(() =>
    ArtifactFiles({ artifact: { files: [{ path: 'fake.docx', content: 'Plain text' }] } }),
  )
  expect(button(tree, 'agentCards.open').disabled).toBe(true)
  expect(state.download).not.toHaveBeenCalled()
})

it('marks a historical reminder query as a query rather than this email being sent', () => {
  const tree = render(() => ResultCard({
    tool: 'query_email_reminders',
    result: { reminders: [{ id: 1, subject: '记得下班', status: 'SENT' }] },
    onPrompt: vi.fn(), disabled: false,
  }))
  const visible = nodes(tree).map(node => text(node.props?.children)).join(' ')
  expect(visible).toContain('agentCards.queried')
  expect(visible).toContain('agentCards.reminderQueryNotice')
  expect(visible).not.toContain('agentCards.completed')
})

it.each([['ACCEPTED', 'mailAccepted'], ['QUEUED', 'mailQueued'], ['UNKNOWN', 'mailUnknown']])(
  'shows the exact immediate email and its %s outcome',
  (deliveryStatus, expected) => {
    const tree = render(() => ResultCard({
      tool: 'send_email',
      result: { ok: deliveryStatus !== 'UNKNOWN', deliveryStatus,
        email: { id: 2, subject: '问候', message: '你在干嘛', status: 'SENT' } },
      onPrompt: vi.fn(), disabled: false,
    }))
    const visible = nodes(tree).map(node => text(node.props?.children)).join(' ')
    expect(visible).toContain('agentCards.mail')
    expect(visible).toContain('agentCards.' + expected)
    expect(visible).toContain('你在干嘛')
    expect(visible).not.toContain('记得下班')
    expect(visible).not.toContain('agentCards.completed')
  },
)

it('gracefully degrades get_user_location approvals on weapp without calling wx.getLocation', async () => {
  const previousEnv = process.env.TARO_ENV
  process.env.TARO_ENV = 'weapp'
  try {
    state.list.mockResolvedValue([
      {
        id: 9,
        conversationId: 7,
        runVersion: 1,
        toolName: 'get_user_location',
        status: 'PENDING',
      },
    ])
    const refresh = vi.fn().mockResolvedValue(undefined)
    const view = () =>
      render(() =>
        ApprovalCards({
          conversationId: 7,
          version: 1,
          status: 'awaiting_approval',
          onRefresh: refresh,
        }),
      )
    view()
    state.effects[0]()
    await vi.waitFor(() => expect(state.values[0]).toHaveLength(1))
    await button(view(), 'agentCards.location').onClick()
    expect(state.getLocation).not.toHaveBeenCalled()
    expect(state.decide).not.toHaveBeenCalled()
    expect(state.toast).toHaveBeenCalledWith({
      title: 'agentCards.locationUnavailable',
      icon: 'none',
      duration: 3000,
    })
  } finally {
    process.env.TARO_ENV = previousEnv
  }
})
