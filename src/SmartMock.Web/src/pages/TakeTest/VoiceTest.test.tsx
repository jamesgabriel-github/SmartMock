/* A voice test in the runner (docs/05 section 5.10). */
import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Check, Test, TestItem } from '../../api/attempts'
import { fakeApi, renderApp } from '../../test/app'
import { aBank } from '../../test/banks'
import { aResult } from '../../test/results'
import { installSpeech } from '../../test/speech'

const item = (position: number, more: Partial<TestItem>): TestItem => ({
  position,
  runAs: 'identification',
  prompt: `Question ${position}?`,
  choices: null,
  itemCount: null,
  language: 'en',
  check: null,
  ...more,
})

const choice = item(1, {
  runAs: 'multipleChoice',
  prompt: 'Who became the first President?',
  choices: ['José Rizal', 'Emilio Aguinaldo', 'Andres Bonifacio', 'Apolinario Mabini'],
})
const typed = item(2, { prompt: 'Who wrote Noli Me Tangere?' })
const third = item(3, { prompt: 'Where was Rizal born?' })

const choiceRead = [choice.prompt, 'A: José Rizal', 'B: Emilio Aguinaldo', 'C: Andres Bonifacio', 'D: Apolinario Mabini']

const aTest = (more: Partial<Test> = {}): Test => ({
  attemptId: 88,
  bankId: 1,
  shareCode: null,
  bankName: 'Philippine History',
  hue: 1,
  style: 'multipleChoice',
  mode: 'practice',
  delivery: 'voice',
  startedAt: '2026-12-04T07:00:00Z',
  deadlineAt: null,
  secondsLeft: null,
  items: [choice, typed, third],
  inARow: 0,
  ...more,
})

const aCheck: Check = {
  position: 1,
  score: 1,
  hit: null,
  total: null,
  matchedBy: null,
  correctAnswer: 'Emilio Aguinaldo',
  correctItems: null,
  explanation: null,
  sourceExcerpt: null,
  inARow: 1,
  bestRun: 1,
  response: { choice: 1, text: null, items: null },
}

const ok = (body: unknown) => ({ status: 200, body })

function open(test: Test = aTest(), language: 'en' | 'tl' = 'en') {
  fakeApi({
    signedIn: true,
    language,
    banks: [aBank(1, 'Philippine History', { hue: 1 })],
    replies: {
      'GET /api/attempts/88/test': ok(test),
      'POST /api/attempts/88/check': ok(aCheck),
      'POST /api/attempts/88/submit': ok(aResult()),
      'DELETE /api/attempts/88': { status: 204 },
    },
  })
  return renderApp('/test/88')
}

const prompt = (text: string) => screen.findByRole('heading', { name: text, level: 2 })
const button = (name: string) => screen.getByRole('button', { name })
const readAloudButton = () => screen.queryByRole('button', { name: 'Read aloud' })

describe('a voice test', () => {
  it('says it’s a voice test, and reads each question as it appears', async () => {
    const speech = installSpeech()
    const { user } = open()
    await prompt(choice.prompt)

    expect(screen.getByRole('main')).toHaveTextContent('Practice · Voice')
    await waitFor(() => expect(speech.reading()).toEqual(choiceRead))

    await user.click(button('Skip'))

    await waitFor(() => expect(speech.reading()).toEqual([typed.prompt]))
  })

  it('reads again on Read aloud', async () => {
    const speech = installSpeech()
    const { user } = open()
    await prompt(choice.prompt)
    await waitFor(() => expect(speech.said()).toHaveLength(5))

    await user.click(button('Read aloud'))

    expect(speech.said()).toHaveLength(10)
    expect(speech.reading()).toEqual(choiceRead)
  })

  it('does not read a question only passed over', async () => {
    const speech = installSpeech()
    const { user } = open()
    await prompt(choice.prompt)

    await user.click(button('Question 2'))
    await user.click(button('Question 3'))

    await waitFor(() => expect(speech.reading()).toEqual([third.prompt]))
    expect(speech.said().map((said) => said.text)).not.toContain(typed.prompt)
  })

  it('stops reading and takes the bar away once the answer is checked', async () => {
    const speech = installSpeech()
    const { user } = open()
    await prompt(choice.prompt)
    await waitFor(() => expect(speech.reading()).toHaveLength(5))

    await user.click(screen.getByRole('radio', { name: 'Emilio Aguinaldo' }))
    await user.click(button('Check answer'))

    expect(await screen.findByText('Tama!')).toBeInTheDocument()
    expect(speech.reading()).toEqual([])
    expect(readAloudButton()).not.toBeInTheDocument()
  })

  it.each([
    ['leaving', ['Leave', 'Leave'], '/banks/1'],
    ['submitting', ['Submit exam', 'Submit'], '/results/88'],
  ])('stops reading on %s', async (_, presses, goesTo) => {
    const speech = installSpeech()
    const { user, router } = open(aTest({ mode: 'exam' }))
    await prompt(choice.prompt)
    await waitFor(() => expect(speech.reading()).toHaveLength(5))

    for (const name of presses) await user.click(button(name))

    await waitFor(() => expect(router.state.location.pathname).toBe(goesTo))
    expect(speech.reading()).toEqual([])
  })

  it('has no voice bar on a question already checked', async () => {
    installSpeech()
    const { user } = open(aTest({ items: [{ ...choice, check: aCheck }, typed] }))
    await prompt(typed.prompt)
    expect(readAloudButton()).toBeInTheDocument()

    await user.click(button('Previous'))

    await prompt(choice.prompt)
    expect(readAloudButton()).not.toBeInTheDocument()
  })

  it('reads an English question in English for a Tagalog account', async () => {
    const speech = installSpeech()
    open(aTest(), 'tl')
    await prompt(choice.prompt)

    expect(screen.getByRole('button', { name: 'Basahin nang malakas' })).toBeInTheDocument()
    await waitFor(() => expect(speech.said()[0]).toMatchObject({ text: choice.prompt, lang: 'en-PH' }))
  })

  it('offers no reading in a browser that cannot, and the answer can still be typed', async () => {
    open(aTest({ items: [typed] }))
    await prompt(typed.prompt)

    expect(readAloudButton()).not.toBeInTheDocument()
    expect(screen.getByLabelText('Your answer')).toBeEnabled()
  })

  it('is silent in a text test', async () => {
    const speech = installSpeech()
    const { user } = open(aTest({ delivery: 'text' }))
    await prompt(choice.prompt)

    await user.click(button('Skip'))

    expect(readAloudButton()).not.toBeInTheDocument()
    expect(speech.said()).toEqual([])
  })
})
