import { useEffect, useRef, useState } from 'react'
import { Text, Textarea, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { Button } from '@/components/ui/Button'
import { Markdown } from '@/components/Markdown'
import { agentApi, type AgentApproval } from '@/api/agent'
import { request } from '@/api/http'
import { t, useLocale } from '@/i18n'
import { getSessionVersion } from '@/utils/privateCache'
import {
  objectPayload,
  resultCardModel,
  cardFieldValue,
  CARD_TOOLS,
  type CardAction,
} from '../resultCardModel'
import type { QuizSubmission } from '../quizSubmission'
export type { QuizSubmission } from '../quizSubmission'
import { parsePlanSteps } from '../planTimeline'
import './InteractiveCards.scss'

type Prompt = (text: string) => Promise<boolean>
const label = (key: string, params?: Record<string, string | number>) =>
  t(`agentCards.${key}`, params)
const statusLabel = (status: string) => {
  const value = label(`statuses.${status}`)
  return value.startsWith('agentCards.') ? status : value
}

const sanitizeDetailPayload = (raw: unknown): unknown => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw
  const clean: Record<string, unknown> = { ...(raw as Record<string, unknown>) }
  delete clean.hint
  delete clean.guidance
  if (clean.result && typeof clean.result === 'object' && !Array.isArray(clean.result)) {
    clean.result = sanitizeDetailPayload(clean.result)
  }
  if (clean.data && typeof clean.data === 'object' && !Array.isArray(clean.data)) {
    clean.data = sanitizeDetailPayload(clean.data)
  }
  return clean
}

const hasVisibleRowContent = (
  row: ReturnType<typeof resultCardModel>['rows'][number],
  family: string,
) =>
  Boolean(
    family === 'memory' ||
      row.title ||
      row.id ||
      row.description ||
      row.status ||
      row.fields.length ||
      row.topics.length ||
      row.actions.length,
  )

export function isReadOnlyCardAction(action: CardAction): boolean {
  return action.kind === 'navigate' || action.kind === 'external'
}

export function ResultCard({
  tool,
  result,
  onPrompt,
  disabled,
}: {
  tool: string
  result: unknown
  onPrompt: Prompt
  disabled: boolean
}) {
  useLocale()
  const card = resultCardModel(tool, result)
  const [details, setDetails] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState(false)
  const [article, setArticle] = useState<{ title: string; content: string } | null>(null)
  const lock = useRef(false)
  if (['quiz', 'files', 'image', 'steps', 'skill'].includes(card.family) && !card.failed) return null
  const visibleRows = card.rows.filter(row => hasVisibleRowContent(row, card.family))
  const perform = async (action: CardAction) => {
    if (lock.current || (disabled && !isReadOnlyCardAction(action))) return
    lock.current = true
    setBusy(action.key + action.id)
    setError(false)
    try {
      if (action.kind === 'external') {
        await Taro.setClipboardData({ data: action.id })
        return
      }
      if (action.kind === 'navigate') {
        const paths: Record<string, string> = {
          // 暂不启用小程序文章发布、内容计划与背诵功能
          // openPost: '/pages/publish/index',
          // openPlan: '/pages/plan-detail/index',
          // openKnowledge: '/pages/recitation-practice/index',
        }
        if (action.key === 'openArticle') {
          const response = await request<{
            task: { title?: string; content?: string }
            versions?: { content?: string }[]
          }>(`/api/blog-agent/tasks/${action.id}`)
          setArticle({
            title: response.task?.title || '',
            content: response.task?.content || response.versions?.[0]?.content || '',
          })
        } else if (paths[action.key])
          await Taro.navigateTo({ url: `${paths[action.key]}?id=${action.id}` })
        return
      }
      if (!(await onPrompt(label(`prompts.${action.key}`, { id: action.id })))) setError(true)
    } catch {
      setError(true)
    } finally {
      lock.current = false
      setBusy('')
    }
  }
  // Generated articles stay in the conversation so returning from preview preserves the chat.
  return (
    <View className="interactive-card">
      <View className="interactive-card-header">
        <Text className="interactive-card-title">
          {card.family === 'tool' && tool ? `${label(card.family)} · ${tool}` : label(card.family)}
        </Text>
        <Text
          className={`interactive-status-pill ${card.failed ? 'is-danger' : card.partial ? 'is-warning' : 'is-success'}`}
        >
          {label(card.statusLabel || (card.failed ? 'failed' : card.partial ? 'partial' : 'completed'))}
        </Text>
      </View>
      {card.notice ? <Text className="interactive-card-meta">{label(card.notice)}</Text> : null}
      {card.error ? <Text className="interactive-card-error">{card.error}</Text> : null}
      {card.empty ? <Text>{label('empty')}</Text> : null}
      {card.summary.map(field => (
        <Text key={field.key} className="interactive-card-meta">
          {label(`fields.${field.key}`)}: {cardFieldValue(field, t)}
        </Text>
      ))}
      {visibleRows.map((row, index) => (
        <View key={`${row.id}:${index}`} className="interactive-card-row">
          <Text className="interactive-card-title">
            {card.family === 'memory'
              ? label('memory')
              : row.title || (row.id ? `#${row.id}` : label(card.family))}
          </Text>
          {row.status ? (
            <Text className="interactive-card-meta">{statusLabel(row.status)}</Text>
          ) : null}
          {row.description ? (
            <Text className="interactive-card-description">{row.description}</Text>
          ) : null}
          {row.fields
            .filter(field => card.family !== 'memory' || field.key !== 'action')
            .map(field => (
              <Text key={field.key} className="interactive-card-meta">
                {label(`fields.${field.key}`)}: {cardFieldValue(field, t)}
              </Text>
            ))}
          {row.topics.map((topic, i) => (
            <Text key={i} className="interactive-card-description">
              {i + 1}. {topic}
            </Text>
          ))}
          <View className="interactive-card-actions">
            {row.actions.map(action => (
              <Button
                key={action.key}
                size="sm"
                variant="secondary"
                disabled={(!isReadOnlyCardAction(action) && disabled) || Boolean(busy)}
                loading={busy === action.key + action.id}
                onClick={() => perform(action)}
              >
                {action.kind === 'external' ? label('copyLink') : label(`actions.${action.key}`)}
              </Button>
            ))}
          </View>
        </View>
      ))}
      {error ? <Text className="interactive-card-error">{label('decisionFailed')}</Text> : null}

      <Button size="sm" variant="ghost" onClick={() => setDetails(!details)}>
        {label('details')}
      </Button>
      {details ? (
        <Text className="interactive-card-description" selectable>
          {JSON.stringify(sanitizeDetailPayload(result), null, 2)}
        </Text>
      ) : null}
      {article ? (
        <View className="interactive-card-preview">
          <Text className="interactive-card-title">{article.title}</Text>
          <Markdown content={article.content || label('empty')} />
          <Button size="sm" onClick={() => Taro.setClipboardData({ data: article.content })}>
            {label('copy')}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setArticle(null)}>
            {label('close')}
          </Button>
        </View>
      ) : null}
    </View>
  )
}

export function PlanStepsCard({ value }: { value: unknown }) {
  useLocale()
  const items = parsePlanSteps(value)
  if (!items.length) return null
  return (
    <View className="interactive-card">
      <Text className="interactive-card-title">{label('steps')}</Text>
      {items.filter(Boolean).map((item, index) => (
        <View className={`interactive-plan-step is-${item.status.toLowerCase()}`} key={index}>
          <Text className="interactive-plan-marker">
            {item.status === 'DONE'
              ? '✓'
              : item.status === 'IN_PROGRESS'
                ? '◉'
                : item.status === 'DROPPED'
                  ? '−'
                  : '○'}
          </Text>
          <View className="interactive-plan-content">
            <Text className="interactive-plan-title">{item.title}</Text>
            <Text className="interactive-card-meta">
              {statusLabel(String(item.status || 'PENDING'))}
            </Text>
            {item.note ? <Text className="interactive-card-meta">{item.note}</Text> : null}
          </View>
        </View>
      ))}
    </View>
  )
}

type Question = {
  id: string
  prompt: string
  type: string
  options: { value: string; label: string }[]
}
export function normalizeQuiz(
  raw: unknown,
): { id: string; title: string; questions: Question[] } | null {
  const parsed = objectPayload(raw)
  const value = objectPayload(parsed.quiz || parsed)
  if (!Array.isArray(value.questions)) return null
  const questions = value.questions
    .filter((row: unknown) => row && typeof row === 'object')
    .map((row: Record<string, unknown>, index: number) => ({
      id: String(row.id || `q${index + 1}`),
      prompt: String(row.prompt || row.question || ''),
      type: String(row.type || 'text'),
      options: Array.isArray(row.options)
        ? row.options.filter(Boolean).map((option, i) =>
            typeof option === 'string'
              ? { value: option, label: option }
              : {
                  value: String(option.value ?? option.id ?? i),
                  label: String(option.label ?? option.text ?? ''),
                },
          )
        : [],
    }))
    .filter((row: Question) => row.prompt)
  return questions.length
    ? {
        id: String(value.id || value.quizId || 'quiz'),
        title: String(value.title || ''),
        questions,
      }
    : null
}

export function QuizCard({
  value,
  onSubmit,
  disabled,
  answered = false,
  submission,
}: {
  value: unknown
  onSubmit: (payload: QuizSubmission) => Promise<boolean>
  disabled: boolean
  answered?: boolean
  submission?: QuizSubmission
}) {
  useLocale()
  const quiz = normalizeQuiz(value)
  const [current, setCurrent] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({})
  const [submitted, setSubmitted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const lock = useRef(false)
  if (!quiz) return <Text className="interactive-card-error">{label('invalid')}</Text>
  const question = quiz.questions[Math.min(current, quiz.questions.length - 1)]
  const displayedAnswers: Record<string, string | string[] | null> = submission
    ? Object.fromEntries(submission.answers.map(item => [item.question_id, item.answer]))
    : answers
  const frozen = disabled || answered || submitted || busy
  const update = (value: string | string[]) => {
    if (!frozen) setAnswers(previous => ({ ...previous, [question.id]: value }))
  }
  const submit = async () => {
    if (frozen || lock.current) return
    lock.current = true
    setBusy(true)
    setError(false)
    try {
      const accepted = await onSubmit({
        type: 'submit_quiz',
        quiz_id: quiz.id,
        answers: quiz.questions.map(item => ({
          question_id: item.id,
          answer: answers[item.id] ?? null,
        })),
      })
      if (accepted) setSubmitted(true)
      else setError(true)
    } catch {
      setError(true)
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return (
    <View className="interactive-card">
      <Text className="interactive-card-title">{quiz.title || label('quiz')}</Text>
      <Text className="interactive-card-meta">
        {label('questionProgress', { current: current + 1, total: quiz.questions.length })}
      </Text>
      <Text className="interactive-card-description">{question.prompt}</Text>
      {question.type === 'text' || !question.options.length ? (
        <Textarea
          className="interactive-card-input"
          value={String(displayedAnswers[question.id] || '')}
          disabled={frozen}
          maxlength={1000}
          onInput={event => update(event.detail.value)}
        />
      ) : (
        question.options.map(option => {
          const answer = displayedAnswers[question.id]
          const selected = Array.isArray(answer)
            ? answer.includes(option.value)
            : answer === option.value
          return (
            <Button
              key={option.value}
              size="sm"
              variant={selected ? 'primary' : 'secondary'}
              disabled={frozen}
              ariaLabel={option.label}
              onClick={() =>
                update(
                  question.type === 'multiple'
                    ? Array.isArray(answer) && selected
                      ? answer.filter(value => value !== option.value)
                      : [...(Array.isArray(answer) ? answer : []), option.value]
                    : option.value,
                )
              }
            >
              {selected ? '✓ ' : ''}
              {option.label}
            </Button>
          )
        })
      )}
      <View className="interactive-card-actions">
        <Button
          size="sm"
          variant="secondary"
          disabled={current === 0}
          onClick={() => setCurrent(current - 1)}
        >
          {label('previous')}
        </Button>
        {current < quiz.questions.length - 1 ? (
          <Button size="sm" variant="secondary" onClick={() => setCurrent(current + 1)}>
            {label('next')}
          </Button>
        ) : (
          <Button size="sm" loading={busy} disabled={frozen} onClick={submit}>
            {label(answered || submitted ? 'submitted' : 'submit')}
          </Button>
        )}
      </View>
      {error ? <Text className="interactive-card-error">{label('submitFailed')}</Text> : null}
    </View>
  )
}

export function ApprovalCards({
  conversationId,
  version,
  status,
  onRefresh,
}: {
  conversationId: number
  version: number
  status: string
  onRefresh: () => Promise<unknown>
}) {
  useLocale()
  const [approvals, setApprovals] = useState<AgentApproval[]>([])
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState<number | null>(null)
  const lock = useRef(false)
  const requestVersion = useRef(0)
  const mounted = useRef(true)
  const load = async () => {
    const requestId = ++requestVersion.current
    const session = getSessionVersion()
    setError(false)
    try {
      const rows = await agentApi.listApprovals(conversationId)
      if (
        mounted.current &&
        requestId === requestVersion.current &&
        session === getSessionVersion()
      )
        setApprovals(rows)
    } catch {
      if (mounted.current && requestId === requestVersion.current) setError(true)
    }
  }
  useEffect(() => {
    mounted.current = true
    if (conversationId > 0) void load()
    return () => {
      mounted.current = false
      requestVersion.current += 1
    }
  }, [conversationId, version, status])
  const decide = async (approval: AgentApproval, approved: boolean) => {
    if (lock.current) return
    const session = getSessionVersion()
    lock.current = true
    setBusy(approval.id)
    setError(false)
    try {
      let location: { latitude: number; longitude: number } | undefined
      if (approved && approval.toolName === 'get_user_location') {
        if (process.env.TARO_ENV === 'weapp') {
          Taro.showToast({
            title: label('locationUnavailable'),
            icon: 'none',
            duration: 3000,
          })
          return
        }
        const value = await Taro.getLocation({ type: 'wgs84' })
        location = { latitude: value.latitude, longitude: value.longitude }
      }
      const result = await agentApi.decideApproval(conversationId, approval.id, approved, location)
      if (!mounted.current || session !== getSessionVersion()) return
      setApprovals(rows => rows.map(row => (row.id === approval.id ? result : row)))
      await onRefresh()
      await load()
    } catch {
      if (mounted.current && session === getSessionVersion()) {
        await load()
        await onRefresh()
        setError(true)
      }
    } finally {
      lock.current = false
      if (mounted.current) setBusy(null)
    }
  }
  return (
    <>
      {approvals
        .filter(row => row.status === 'PENDING' || row.runVersion === version)
        .map(approval => (
          <View key={approval.id} className="interactive-card">
            <Text className="interactive-card-title">
              {approval.status === 'PENDING' ? label('pending') : statusLabel(approval.status)}
            </Text>
            <Text className="interactive-card-description">
              {approval.summary?.reason ||
                label('operation', { tool: label(CARD_TOOLS[approval.toolName] || 'tool') })}
            </Text>
            <Text className="interactive-card-meta">{statusLabel(approval.status)}</Text>

            {approval.summary?.args ? (
              <Text selectable className="interactive-card-description">
                {JSON.stringify(approval.summary.args, null, 2)}
              </Text>
            ) : null}
            {approval.errorMessage ? (
              <Text className="interactive-card-error">{approval.errorMessage}</Text>
            ) : null}
            {approval.status === 'PENDING' ? (
              <View className="interactive-card-actions">
                <Button
                  size="sm"
                  loading={busy === approval.id}
                  disabled={busy !== null}
                  onClick={() => decide(approval, true)}
                >
                  {label(approval.toolName === 'get_user_location' ? 'location' : 'approve')}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy !== null}
                  onClick={() => decide(approval, false)}
                >
                  {label('reject')}
                </Button>
              </View>
            ) : null}
          </View>
        ))}
      {error ? (
        <View className="interactive-card">
          <Text className="interactive-card-error">{label('approvalFailed')}</Text>
          <Button size="sm" disabled={busy !== null} onClick={load}>
            {label('retry')}
          </Button>
        </View>
      ) : null}
    </>
  )
}
