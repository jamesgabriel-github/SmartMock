/* Tests and results (docs/06 section 5.4). */
import {
  queryOptions,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import { bankChanged, banksKey } from './banks'
import { deleteJson, getJson, postJson } from './client'
import { progressKey } from './progress'

export type TestStyle = 'multipleChoice' | 'identification'
export type TestMode = 'practice' | 'exam'
export type TestDelivery = 'text' | 'voice'

/** How one question runs, decided when the test starts. */
export type RunAs = 'multipleChoice' | 'identification' | 'enumeration' | 'trueFalse'

export type TestSettings = {
  style: TestStyle
  mode: TestMode
  count: number
  shuffle: boolean
  /** Null for no timer. */
  timerMinutes: number | null
  delivery: TestDelivery
}

export type TestItem = {
  position: number
  runAs: RunAs
  prompt: string
  /** Multiple choice only. */
  choices: string[] | null
  /** Enumeration only: how many items to write. */
  itemCount: number | null
  language: 'en' | 'fil' | null
  /** Practice: the grade, once checked. */
  check: Check | null
}

/** One answer: a choice for multiple choice, a text for identification and true or false, or items for
    enumeration. */
export type AnswerInput = {
  position: number
  choice?: number
  text?: string
  items?: string[]
}

export type MatchedBy = 'exact' | 'alternate' | 'typo'

/** The grade of a checked answer, with the answer itself. */
export type Check = {
  position: number
  /** 0 to 1. */
  score: number
  /** Enumeration only. */
  hit: number | null
  total: number | null
  /** Identification only, when right. */
  matchedBy: MatchedBy | null
  correctAnswer: string
  correctItems: string[] | null
  explanation: string | null
  sourceExcerpt: string | null
  inARow: number
  bestRun: number
  /** What was answered. */
  response: { choice: number | null; text: string | null; items: string[] | null }
}

/** A test while it's running. It holds no answers, apart from those of checked questions. */
export type Test = {
  /** Null for a guest's test, which isn't saved. */
  attemptId: number | null
  /** Null if the bank is gone, or isn't yours. */
  bankId: number | null
  /** The code a test from a shared bank came through. */
  shareCode: string | null
  bankName: string
  hue: number
  style: TestStyle
  mode: TestMode
  delivery: TestDelivery
  startedAt: string
  deadlineAt: string | null
  /** By the server's clock. */
  secondsLeft: number | null
  items: TestItem[]
  inARow: number
}

const testPath = (attemptId: number) => `/api/attempts/${attemptId}`

/** An unfinished test. It's read when its screen opens and then left alone, because the screen holds the
    answers typed since; nothing of it is kept after leaving. */
export function useTest(attemptId: number) {
  return useQuery({
    queryKey: ['test', attemptId],
    queryFn: ({ signal }) => getJson<Test>(`${testPath(attemptId)}/test`, signal),
    enabled: Number.isSafeInteger(attemptId),
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

export const readTest = (attemptId: number) => getJson<Test>(`${testPath(attemptId)}/test`)

export const checkAnswer = (attemptId: number, answer: AnswerInput) =>
  postJson<Check>(`${testPath(attemptId)}/check`, answer)

export const submitTest = (attemptId: number, answers: AnswerInput[], timedOut: boolean) =>
  postJson<TestResult>(`${testPath(attemptId)}/submit`, { answers, timedOut })

export const leaveTest = (attemptId: number) => deleteJson(testPath(attemptId))

export type ResultVerdict = 'excellent' | 'passed' | 'almost' | 'keepReviewing'

/** One question on the results page. */
export type ResultItem = {
  position: number
  runAs: RunAs
  prompt: string
  /** The picked option or typed text; True or False for true or false. Null when blank, and for enumeration. */
  yourAnswer: string | null
  /** Enumeration only. Null when blank. */
  yourItems: string[] | null
  correctAnswer: string
  correctItems: string[] | null
  /** 0 to 1. */
  score: number
  hit: number | null
  total: number | null
  matchedBy: MatchedBy | null
  explanation: string | null
  sourceExcerpt: string | null
}

/** A finished test. */
export type TestResult = {
  /** Null for a guest's test, which isn't saved. */
  id: number | null
  /** Null when there's no bank of yours to go back to. */
  bankId: number | null
  bankExists: boolean
  shareCode: string | null
  bankName: string
  hue: number
  style: TestStyle
  mode: TestMode
  delivery: TestDelivery
  startedAt: string
  finishedAt: string
  durationSeconds: number
  timedOut: boolean
  questionCount: number
  score: number
  percent: number
  passMark: number
  verdict: ResultVerdict
  fullyCorrect: number
  /** Practice only: the longest run of fully right answers. */
  bestRun: number | null
  isNewBest: boolean
  /** Only the ways of running that were in the test. */
  byType: { runAs: RunAs; got: number; of: number }[]
  items: ResultItem[]
}

const resultKey = (attemptId: number) => ['result', attemptId] as const

const resultQuery = (attemptId: number) =>
  queryOptions({
    queryKey: resultKey(attemptId),
    queryFn: ({ signal }) => getJson<TestResult>(testPath(attemptId), signal),
  })

export function useResult(attemptId: number) {
  return useQuery({ ...resultQuery(attemptId), enabled: Number.isSafeInteger(attemptId) })
}

/** One finished test in the history. */
export type AttemptRow = {
  id: number
  bankName: string
  hue: number
  mode: TestMode
  questionCount: number
  percent: number
  passed: boolean
  finishedAt: string
}

export type AttemptPage = {
  items: AttemptRow[]
  /** What to ask for the next page with; null on the last one. */
  nextBefore: number | null
}

const historyKey = ['attempts'] as const

/** Every finished test, newest first, a page at a time. */
export function useHistory() {
  return useInfiniteQuery({
    queryKey: historyKey,
    queryFn: ({ pageParam, signal }) =>
      getJson<AttemptPage>(pageParam === null ? '/api/attempts' : `/api/attempts?before=${pageParam}`, signal),
    initialPageParam: null as number | null,
    getNextPageParam: (page) => page.nextBefore,
  })
}

/** The bank of the latest finished test. Null with no tests, or when that bank is gone or isn't yours. */
export async function readLatestBankId(client: QueryClient) {
  const latest = (await getJson<AttemptPage>('/api/attempts?limit=1')).items[0]
  // A row doesn't say which bank it came from; its result does.
  return latest ? (await client.fetchQuery(resultQuery(latest.id))).bankId : null
}

/** The test each app has only just finished, kept in memory so a reload forgets it. */
const justFinished = new WeakMap<QueryClient, number>()

/** Keeps the result a submit sent back, and notes that its page is about to open for the first time. */
export function keepResult(client: QueryClient, attemptId: number, result: TestResult) {
  client.setQueryData(resultKey(attemptId), result)
  justFinished.set(client, attemptId)
}

export const wasJustFinished = (client: QueryClient, attemptId: number) => justFinished.get(client) === attemptId

export const forgetJustFinished = (client: QueryClient) => void justFinished.delete(client)

/** A finished test changes the banks' best scores, the history and the progress on Home. */
export function testFinished(client: QueryClient) {
  for (const queryKey of [banksKey, ['bank'], historyKey, progressKey]) void client.invalidateQueries({ queryKey })
}

export function useStartTest() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (settings: TestSettings & { bankId: number }) => postJson<Test>('/api/attempts', settings),
    // A refusal usually means the bank changed somewhere else, so its counts are read again.
    onError: (_, { bankId }) => bankChanged(client, bankId),
  })
}
