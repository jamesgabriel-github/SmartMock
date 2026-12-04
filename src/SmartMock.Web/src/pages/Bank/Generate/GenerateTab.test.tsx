import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { fakeApi, problem, renderApp } from '../../../test/app'
import { aBank } from '../../../test/banks'
import { setReducedMotion } from '../../../test/screen'
import { aSource, aWaitingSource, generated, sentences } from '../../../test/sources'

const notes = sentences.join(' ')
const start = 'POST /api/banks/1/sources'
const status = 'GET /api/sources/5'
const save = 'POST /api/sources/5/drafts'

const started = { status: 202, body: { sourceId: 5 } }
const ok = (body: unknown) => ({ status: 200, body })

type Replies = Record<string, { status: number; body?: unknown }>

async function open({ source = aSource(5), replies = {} as Replies, still = true } = {}) {
  setReducedMotion(still)
  const api = fakeApi({
    signedIn: true,
    banks: [aBank(1, 'Biology')],
    replies: { [start]: started, [status]: ok(source), [save]: { status: 201, body: { created: 2 } }, ...replies },
  })
  const app = renderApp('/banks/1?tab=generate')
  await screen.findByRole('tab', { name: 'Generate drafts', selected: true })
  return { api, ...app }
}

const generateButton = () => screen.getByRole('button', { name: 'Generate drafts' })
const textArea = () => screen.getByRole('textbox', { name: 'Text to generate from' })
const alert = () => screen.getByRole('alert')

type User = Awaited<ReturnType<typeof open>>['user']

async function paste(user: User, text = notes) {
  await user.click(textArea())
  await user.paste(text)
  await user.click(generateButton())
}

const chooseFile = (file: File) => fireEvent.change(screen.getByLabelText('File'), { target: { files: [file] } })

const sent = (api: Awaited<ReturnType<typeof open>>['api']) => api.calls.filter((c) => c.method === 'POST')

describe('the bank page tabs', () => {
  it('opens on Questions, and keeps the tab in the address', async () => {
    fakeApi({ signedIn: true, banks: [aBank(1, 'Biology')] })
    const { user, router } = renderApp('/banks/1')

    expect(
      await screen.findByText(
        'No questions yet. Write one, open Generate drafts to make them from your notes, or Import a test you already have.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Questions' })).toHaveAttribute('aria-selected', 'true')

    await user.click(screen.getByRole('tab', { name: 'Generate drafts' }))
    expect(router.state.location.search).toBe('?tab=generate')
    expect(textArea()).toHaveAttribute('placeholder', 'Paste a lesson, a reviewer or your notes')

    await user.keyboard('{ArrowLeft}')
    expect(router.state.location.search).toBe('')
    expect(screen.getByRole('tab', { name: 'Questions' })).toHaveFocus()
  })
})

describe('generating drafts', () => {
  it('asks for a few sentences first', async () => {
    const { api, user } = await open()

    await paste(user, 'Too short to use.')

    expect(alert()).toHaveTextContent('Paste at least a few sentences.')
    expect(sent(api)).toHaveLength(0)
  })

  it.each([
    ['example.com', 'Enter a full web address that starts with http:// or https://.'],
    ['ftp://example.com', 'Only http and https addresses work.'],
  ])('checks the address %s', async (typed, message) => {
    const { api, user } = await open()
    await user.click(screen.getByRole('tab', { name: 'Web page' }))

    await user.type(screen.getByLabelText('Address of a public web page'), typed)
    await user.click(generateButton())

    expect(alert()).toHaveTextContent(message)
    expect(sent(api)).toHaveLength(0)
  })

  it('shows why the server turned an address down', async () => {
    const { user } = await open({ replies: { [start]: problem(400, 'validation_failed', { url: ['url_private'] }) } })
    await user.click(screen.getByRole('tab', { name: 'Web page' }))

    await user.type(screen.getByLabelText('Address of a public web page'), 'http://192.168.1.1')
    await user.click(generateButton())

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That address is on a private network. Use a public web page.',
    )
    expect(screen.getByLabelText('Address of a public web page')).toHaveValue('http://192.168.1.1')
    expect(generateButton()).toBeEnabled()
  })

  it('checks a file when it is chosen, and wants one before sending', async () => {
    const { api, user } = await open()
    await user.click(screen.getByRole('tab', { name: 'Upload a file' }))
    expect(screen.getByText('.txt, .md, .pdf, .docx up to 10 MB.')).toBeInTheDocument()

    await user.click(generateButton())
    expect(alert()).toHaveTextContent('Choose a file first.')

    chooseFile(new File(['x'], 'slides.pptx'))
    expect(alert()).toHaveTextContent('SmartMock reads .txt, .md, .pdf, .docx files. .pptx isn’t one of them.')
    await user.click(generateButton())
    expect(sent(api)).toHaveLength(0)
  })

  it('uploads a file as a form', async () => {
    const { api, user } = await open({ source: aSource(5, { kind: 'file', label: 'notes.pdf' }) })
    await user.click(screen.getByRole('tab', { name: 'Upload a file' }))

    chooseFile(new File(['%PDF-'], 'notes.pdf'))
    await user.click(generateButton())

    expect(await screen.findByText('· notes.pdf')).toBeInTheDocument()
    const [call] = sent(api)
    expect(call.path).toBe('/api/banks/1/sources')
    expect((call.body as FormData).get('file')).toMatchObject({ name: 'notes.pdf' })
    expect(call.headers).not.toHaveProperty('Content-Type')
    expect(call.headers).toHaveProperty('X-XSRF-TOKEN')
  })

  it('says what it is doing and asks until the job is done', async () => {
    const waiting = aWaitingSource(5, { kind: 'url', label: 'en.wikipedia.org', status: 'extracting' })
    const { api, user } = await open({ source: waiting })
    await user.click(screen.getByRole('tab', { name: 'Web page' }))
    await user.type(screen.getByLabelText('Address of a public web page'), 'https://en.wikipedia.org/wiki/Leaf')
    await user.click(generateButton())

    expect(await screen.findByText('Downloading the page and pulling out the article text…')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Working…' })).toBeDisabled()
    expect(sent(api)[0].body).toEqual({ kind: 'url', url: 'https://en.wikipedia.org/wiki/Leaf' })

    api.replies[status] = ok(aWaitingSource(5, { kind: 'url', status: 'generating' }))
    expect(await screen.findByText('Making questions…', undefined, { timeout: 3000 })).toBeInTheDocument()

    api.replies[status] = ok(aSource(5, { kind: 'url', label: 'en.wikipedia.org' }))
    expect(await screen.findByRole('heading', { name: 'Done reading' }, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.getByText('· en.wikipedia.org')).toBeInTheDocument()
    const asked = api.calls.filter((c) => c.path === '/api/sources/5').length

    // Done, so it stops asking.
    await new Promise((resolve) => setTimeout(resolve, 1300))
    expect(api.calls.filter((c) => c.path === '/api/sources/5')).toHaveLength(asked)
  }, 15_000)

  it('shows why a job failed, and lets you try again', async () => {
    const { user } = await open({
      source: aWaitingSource(5, { status: 'failed', errorCode: 'no_questions' }),
    })

    await paste(user)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No questions came out of this text. Basic mode works best on textbook-style sentences.',
    )
    expect(generateButton()).toBeEnabled()
    expect(textArea()).toHaveValue(notes)
  })

  it('replays the scan before showing the questions', async () => {
    const { user } = await open({ still: false })

    await paste(user)

    expect(await screen.findByRole('heading', { name: 'Reading your text…' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reading…' })).toBeDisabled()
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()

    expect(await screen.findByRole('heading', { name: 'Done reading' }, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.getAllByRole('checkbox')).toHaveLength(3)
  })

  it('marks which sentences became questions', async () => {
    const { user } = await open()

    await paste(user)

    const scan = (await screen.findByRole('heading', { name: 'Done reading' })).closest('section')!
    expect(within(scan).getByRole('status')).toHaveTextContent('3 became questions · 1 skipped')
    const span = (text: string) => within(scan).getByText(text)
    expect(span(sentences[0])).toHaveClass('is-question')
    expect(span(sentences[1])).toHaveClass('is-skipped')
    expect(scan).toHaveTextContent('Highlighted became a question')
    expect(scan).toHaveTextContent('Faded was skipped; reasons are listed below')
  })

  it('shows only the counter for a very long text', async () => {
    const many = Array.from({ length: 201 }, (_, i) => `Sentence number ${i}.`)
    const { user } = await open({
      source: aSource(5, { sentences: many, result: { questions: [generated(0)], skipped: [] } }),
    })

    await paste(user)

    expect(await screen.findByText('1 became a question')).toBeInTheDocument()
    expect(screen.queryByText('Sentence number 7.')).not.toBeInTheDocument()
  })

  it('lists the questions, ticked, and the skipped sentences with reasons', async () => {
    const { user } = await open({
      source: aSource(5, {
        result: {
          questions: aSource(5).result!.questions,
          skipped: [
            { sentenceIndex: 1, sentence: sentences[1], reason: 'tooShort' },
            { sentenceIndex: 4, sentence: 'One too many.', reason: 'overLimit' },
          ],
        },
      }),
    })

    await paste(user)

    const box = await screen.findByRole('checkbox', { name: 'What is the green pigment that absorbs light called?' })
    expect(box).toBeChecked()
    const card = box.closest('label')!
    expect(card).toHaveTextContent('Objective · MC or ID')
    expect(card).toHaveTextContent('“Called” · score 0.95')
    expect(card).toHaveTextContent('Answerchlorophyll · wrong: stomata, nucleus, membrane')
    expect(card).toHaveTextContent(sentences[2])
    expect(screen.getByText('True or false · score 0.70')).toBeInTheDocument()
    expect(screen.getByText('· Pasted text')).toBeInTheDocument()
    const skipped = screen.getByRole('heading', { name: /Skipped sentences/ }).closest('section')!
    expect(skipped).toHaveTextContent('Too short to make a question')
    expect(skipped).toHaveTextContent('Over the question limit')
    // Pasted text is already on the page.
    expect(screen.queryByRole('button', { name: 'See the text SmartMock read' })).not.toBeInTheDocument()
  })

  it('saves only the ticked questions, once, and goes back to Questions', async () => {
    const { api, user, router } = await open()
    await paste(user)

    await user.click(await screen.findByText('What is the green pigment that absorbs light called?'))
    expect(
      screen.getByRole('checkbox', { name: 'What is the green pigment that absorbs light called?' }),
    ).not.toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Save 2 as drafts' }))

    expect(await screen.findByText('2 drafts added. Review them, then mark them Ready.')).toBeInTheDocument()
    expect(sent(api).at(-1)).toMatchObject({ path: '/api/sources/5/drafts', body: { indexes: [0, 2] } })
    expect(router.state.location.search).toBe('?filter=draft')
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Questions' })).toHaveFocus())
  })

  it('has nothing to save with nothing ticked', async () => {
    const { user } = await open()
    await paste(user)

    for (const box of await screen.findAllByRole('checkbox')) await user.click(box)

    expect(screen.getByRole('button', { name: 'Save 0 as drafts' })).toBeDisabled()
  })

  it('says when the drafts were already saved', async () => {
    const { user, router } = await open({ replies: { [save]: problem(409, 'drafts_already_saved') } })
    await paste(user)

    await user.click(await screen.findByRole('button', { name: 'Save 3 as drafts' }))

    expect(await screen.findByText('These drafts are already saved.')).toBeInTheDocument()
    expect(router.state.location.search).toBe('?tab=generate')
  })

  it('shows the text it read from a page, to fix and run again', async () => {
    const { user } = await open({
      source: aSource(5, { kind: 'url', label: 'example.com', textTruncated: true, text: 'The messy text.' }),
    })
    await user.click(screen.getByRole('tab', { name: 'Web page' }))
    await user.type(screen.getByLabelText('Address of a public web page'), 'https://example.com')
    await user.click(generateButton())

    expect(
      await screen.findByText('That was long, so SmartMock read only the first 100,000 characters.'),
    ).toBeInTheDocument()
    const toggle = screen.getByRole('button', { name: 'See the text SmartMock read' })
    expect(screen.queryByText('The messy text.')).not.toBeInTheDocument()
    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('The messy text.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Edit and generate again' }))

    expect(screen.getByRole('tab', { name: 'Paste text' })).toHaveAttribute('aria-selected', 'true')
    expect(textArea()).toHaveValue('The messy text.')
    expect(textArea()).toHaveFocus()
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })
})
