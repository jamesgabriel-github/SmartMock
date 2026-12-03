/* A voice test in the runner (docs/05 section 5.10). */
import { act, screen, waitFor, within } from '@testing-library/react'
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
  const api = fakeApi({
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
  return { api, ...renderApp('/test/88') }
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

const speakButton = () => button('Speak answer')
const listeningButton = () => button('Listening… tap to stop')
const heard = () => screen.queryByTestId('heard')
const use = () => button('Use this answer')
const noUse = () => expect(screen.queryByRole('button', { name: 'Use this answer' })).not.toBeInTheDocument()

const listed = item(3, { runAs: 'enumeration', prompt: 'Name the three branches.', itemCount: 3 })
const truth = item(4, { runAs: 'trueFalse', prompt: 'Noli Me Tangere was published in 1887.' })

/** A voice test in a browser that listens too, with the microphone on. */
async function listen(first: TestItem = choice, more: Partial<Test> = {}) {
  const speech = installSpeech({ listens: true })
  const opened = open(aTest({ items: [first, third], ...more }))
  await prompt(first.prompt)
  await opened.user.click(speakButton())
  return { speech, ...opened }
}

describe('a spoken answer', () => {
  it('listens in the question’s language, and turns the reading off', async () => {
    const { speech } = await listen({ ...choice, language: 'fil' })

    expect(speech.mic()).toMatchObject({ lang: 'fil-PH', continuous: true, interimResults: true, state: 'listening' })
    expect(listeningButton()).toBeInTheDocument()
    // Pressed before the question was read, so it isn't read over the answer.
    await act(() => new Promise((resolve) => setTimeout(resolve, 500)))
    expect(speech.said()).toEqual([])
  })

  it('shows the words, and fills in the answer only when they’re used', async () => {
    const { speech, user, api } = await listen()

    speech.mic().hear('emilio…')
    expect(heard()).toHaveTextContent('Heard emilio')
    noUse()

    speech.mic().hear('Emilio Aguinaldo.')
    noUse()
    await user.click(listeningButton())
    expect(speech.mic().state).toBe('stopping')
    speech.mic().end()

    expect(heard()).toHaveTextContent('Heard Emilio Aguinaldo.')
    expect(screen.getByRole('radio', { name: 'Emilio Aguinaldo' })).not.toBeChecked()
    expect(button('Check answer')).toBeDisabled()

    await user.click(use())

    expect(screen.getByRole('radio', { name: 'Emilio Aguinaldo' })).toBeChecked()
    expect(heard()).not.toBeInTheDocument()
    expect(api.calls.filter((call) => call.method === 'POST')).toEqual([])

    // From here Enter checks.
    await user.keyboard('{Enter}')

    expect(await screen.findByText('Tama!')).toBeInTheDocument()
    expect(api.calls.find((call) => call.path === '/api/attempts/88/check')?.body).toEqual({ position: 1, choice: 1 })
  })

  it('goes into an identification box, where it can still be changed by typing', async () => {
    const { speech, user } = await listen(typed)

    speech.mic().hear('Jose Rizal')
    speech.mic().end()
    await user.click(use())

    const box = screen.getByLabelText('Your answer')
    expect(box).toHaveValue('Jose Rizal')
    await user.type(box, ' Jr')
    expect(box).toHaveValue('Jose Rizal Jr')
  })

  it('fills a list’s boxes, showing where it will be split', async () => {
    const { speech, user } = await listen(listed)

    speech.mic().hear('executive.', 'legislative and judicial')
    speech.mic().end()

    expect(heard()).toHaveTextContent('executive, legislative and judicial')
    await user.click(use())
    expect(screen.getByLabelText('Item 1')).toHaveValue('executive')
    expect(screen.getByLabelText('Item 2')).toHaveValue('legislative')
    expect(screen.getByLabelText('Item 3')).toHaveValue('judicial')
  })

  it.each([
    ['multiple choice', choice],
    ['true or false', truth],
  ])('says so when the words pick nothing in %s', async (_, asked) => {
    const { speech, user } = await listen(asked)

    speech.mic().hear('banana')
    speech.mic().end()
    await user.click(use())

    expect(screen.getByRole('alert')).toHaveTextContent('That didn’t match a choice. Try again, or tap one.')
    expect(heard()).toHaveTextContent('banana')

    await user.click(speakButton())

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(heard()).not.toBeInTheDocument()
  })

  it('can be thrown away', async () => {
    const { speech, user } = await listen()

    speech.mic().hear('Emilio Aguinaldo')
    speech.mic().end()
    await user.click(button('Discard'))

    expect(heard()).not.toBeInTheDocument()
    expect(speakButton()).toHaveFocus()
    expect(screen.getByRole('radio', { name: 'Emilio Aguinaldo' })).not.toBeChecked()
  })

  it('keeps words the browser hadn’t finished with when it stops by itself', async () => {
    const { speech } = await listen()

    speech.mic().hear('emilio…')
    speech.mic().end()

    expect(speakButton()).toBeInTheDocument()
    expect(heard()).toHaveTextContent('emilio')
    expect(use()).toBeEnabled()
  })

  it('only switches the microphone off when nothing is heard', async () => {
    const { speech } = await listen()

    speech.mic().fail('no-speech')

    expect(speakButton()).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(heard()).not.toBeInTheDocument()
  })

  it.each([
    ['not-allowed', 'Microphone access is off. Type your answer instead.'],
    ['service-not-allowed', 'Microphone access is off. Type your answer instead.'],
    ['network', 'Couldn’t start listening. Try again or type your answer.'],
    ['audio-capture', 'Couldn’t start listening. Try again or type your answer.'],
  ])('explains the “%s” error, and typing still works', async (error, message) => {
    const { speech, user } = await listen(typed)

    speech.mic().fail(error)

    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(speakButton()).toBeInTheDocument()
    await user.type(screen.getByLabelText('Your answer'), 'Rizal')
    expect(button('Check answer')).toBeEnabled()
  })

  it('explains a microphone that won’t start', async () => {
    installSpeech({ listens: true, micBroken: true })
    const { user } = open()
    await prompt(choice.prompt)

    await user.click(speakButton())

    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t start listening. Try again or type your answer.')
    expect(speakButton()).toBeInTheDocument()
  })

  it('switches the microphone off to read the question again', async () => {
    const { speech, user } = await listen()
    speech.mic().hear('Emilio…')

    await user.click(button('Read aloud'))

    expect(speech.mic().state).toBe('off')
    expect(speech.reading()).toEqual(choiceRead)
    expect(heard()).toHaveTextContent('Emilio')
    expect(speakButton()).toBeInTheDocument()
  })

  it('stops the reading when the microphone is switched on', async () => {
    const speech = installSpeech({ listens: true })
    const { user } = open()
    await prompt(choice.prompt)
    await waitFor(() => expect(speech.reading()).toEqual(choiceRead))

    await user.click(speakButton())

    expect(speech.reading()).toEqual([])
  })

  it('is dropped, with the microphone off, on moving to another question', async () => {
    const { speech, user } = await listen()
    speech.mic().hear('Emilio Aguinaldo')

    await user.click(button('Skip'))

    await prompt(third.prompt)
    expect(speech.mic().state).toBe('off')
    expect(heard()).not.toBeInTheDocument()
    await user.click(button('Previous'))
    expect(heard()).not.toBeInTheDocument()
  })

  it('has the microphone off as soon as an answer is sent', async () => {
    const { speech, user } = await listen()
    await user.click(screen.getByRole('radio', { name: 'Emilio Aguinaldo' }))

    await user.click(button('Check answer'))

    expect(speech.mic().state).toBe('off')
    expect(await screen.findByText('Tama!')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Speak answer' })).not.toBeInTheDocument()
  })

  it('has the microphone off after leaving the test', async () => {
    const { speech, user, router } = await listen()

    await user.click(button('Leave'))
    await user.click(button('Leave'))

    await waitFor(() => expect(router.state.location.pathname).toBe('/banks/1'))
    expect(speech.mic().state).toBe('off')
  })

  it('sends only what was used, in an exam', async () => {
    const { speech, user, api } = await listen(typed, { mode: 'exam' })
    speech.mic().hear('Jose Rizal')
    speech.mic().end()
    await user.click(use())
    expect(screen.getByRole('main')).toHaveTextContent('1 of 2 answered')

    await user.click(button('Next'))
    await user.click(speakButton())
    speech.mic().hear('Calamba')
    speech.mic().end()
    await user.click(button('Submit exam'))
    await user.click(button('Submit'))

    await waitFor(() =>
      expect(api.calls.find((call) => call.path === '/api/attempts/88/submit')?.body).toEqual({
        answers: [{ position: 2, text: 'Jose Rizal' }],
        timedOut: false,
      }),
    )
  })

  it('is in Tagalog for a Tagalog account', async () => {
    const speech = installSpeech({ listens: true })
    const { user } = open(aTest(), 'tl')
    await prompt(choice.prompt)

    await user.click(button('Sabihin ang sagot'))
    speech.mic().hear('saging')
    speech.mic().end()

    expect(heard()).toHaveTextContent('Narinig saging')
    await user.click(button('Gamitin ang sagot na ito'))
    expect(screen.getByRole('alert')).toHaveTextContent('Walang tumugmang pagpipilian.')
    expect(within(heard()!).getByRole('button', { name: 'Itapon' })).toBeInTheDocument()
  })

  it('isn’t offered where the browser can’t listen', async () => {
    installSpeech()
    open()
    await prompt(choice.prompt)

    expect(readAloudButton()).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Speak answer' })).not.toBeInTheDocument()
  })
})
