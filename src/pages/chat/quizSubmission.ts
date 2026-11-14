export type QuizSubmission = {
  type: 'submit_quiz'
  quiz_id: string
  answers: { question_id: string; answer: string | string[] | null }[]
}

/** Ordinary JSON-looking chat messages must not be mistaken for saved quiz answers. */
export function parseQuizSubmission(value: unknown): QuizSubmission | null {
  let parsed: any = value
  try {
    if (typeof value === 'string') parsed = JSON.parse(value)
  } catch {
    return null
  }
  if (
    !parsed ||
    parsed.type !== 'submit_quiz' ||
    typeof parsed.quiz_id !== 'string' ||
    !parsed.quiz_id ||
    !Array.isArray(parsed.answers)
  )
    return null
  if (
    !parsed.answers.every(
      (row: any) =>
        row &&
        typeof row.question_id === 'string' &&
        row.question_id &&
        (row.answer === null ||
          typeof row.answer === 'string' ||
          (Array.isArray(row.answer) &&
            row.answer.every((answer: unknown) => typeof answer === 'string'))),
    )
  )
    return null
  return parsed
}
