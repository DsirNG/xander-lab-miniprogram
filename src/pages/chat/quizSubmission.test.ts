import { expect, it } from 'vitest'
import { parseQuizSubmission } from './quizSubmission'
it('accepts persisted single, multiple and text quiz answers', () => {
  const value = {
    type: 'submit_quiz',
    quiz_id: 'quiz-7',
    answers: [
      { question_id: 'a', answer: 'A' },
      { question_id: 'b', answer: ['X', 'Y'] },
      { question_id: 'c', answer: null },
    ],
  }
  expect(parseQuizSubmission(JSON.stringify(value))).toEqual(value)
})
it('does not lock quiz cards or crash on ordinary malformed JSON-like user messages', () => {
  for (const value of [
    'hello',
    '{bad',
    '{}',
    { type: 'submit_quiz', quiz_id: 'q' },
    { type: 'submit_quiz', quiz_id: 'q', answers: {} },
    { type: 'submit_quiz', quiz_id: 'q', answers: [null] },
    { type: 'submit_quiz', quiz_id: 'q', answers: [{ question_id: 'a', answer: {} }] },
  ])
    expect(parseQuizSubmission(value)).toBeNull()
})
