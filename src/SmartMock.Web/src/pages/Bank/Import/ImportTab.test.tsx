import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { fakeApi, problem, renderApp } from '../../../test/app'
import { aBank } from '../../../test/banks'
import { anImport } from '../../../test/imports'
import {
  addButton,
  box,
  choose,
  drag,
  fileText,
  find,
  findButton,
  found,
  hold,
  open,
  paper,
  popup,
  popupButton,
  read,
  save,
  sent,
  type,
  uploadButton,
  type App,
} from '../../../test/importTab'

// jsdom can't run pdf.js, so a PDF goes straight to the server here. PhotoImport.test.tsx opens them.
vi.mock('./reading/pdf', () => ({ openPdf: () => Promise.reject(new Error('no pdf.js here')) }))

const science = new File([paper], 'science.txt', { type: 'text/plain' })
const word = new File(['PK'], 'health.docx')

type Replies = Parameters<typeof open>[0]

const cardOf = (prompt: string) => screen.getByRole('checkbox', { name: prompt }).closest('li')!

async function addFile(user: App['user'], file: File) {
  await user.click(uploadButton())
  choose(file)
  await waitFor(() => expect(addButton()).toBeEnabled())
  await user.click(addButton())
}

async function findThem(replies: Replies = {}) {
  const app = await open(replies)
  await type(app.user)
  await app.user.click(findButton())
  await screen.findByRole('button', { name: /^Save \d+ as drafts$/ })
  return app
}

describe('the Import a test tab', () => {
  it('is the third tab, kept in the address', async () => {
    fakeApi({ signedIn: true, banks: [aBank(1, 'Biology')] })
    const { user, router } = renderApp('/banks/1')

    await user.click(await screen.findByRole('tab', { name: 'Import a test' }))

    expect(router.state.location.search).toBe('?tab=import')
    expect(box()).toHaveAttribute('placeholder', expect.stringContaining('*b. Jupiter'))
    expect(box()).toHaveAttribute('maxlength', '100000')
    await user.keyboard('{ArrowRight}')
    expect(router.state.location.search).toBe('')
    await user.keyboard('{ArrowLeft}')
    expect(router.state.location.search).toBe('?tab=import')
    expect(screen.getByRole('tab', { name: 'Import a test' })).toHaveFocus()
  })

  it('explains how to mark the answers', async () => {
    await open()

    expect(box()).toHaveAccessibleDescription(
      'Marking the answers: put * before the right choice, like *b. For true or false and identification, write the answer before the number, like True 2. or cell 3. An answer key at the bottom works too.',
    )
    expect(screen.getByText('Only import tests you’re allowed to use.')).toBeInTheDocument()
  })

  it('asks for the questions first', async () => {
    const { api, user } = await open()

    await type(user, '1. Too short?')
    await user.click(findButton())

    expect(screen.getByRole('alert')).toHaveTextContent('Type or paste the test questions first, or upload a file or photos.')
    expect(sent(api, find)).toHaveLength(0)
  })

  it('sends typed text and shows what was found', async () => {
    const { api, user } = await open()
    const held = hold(find)
    await type(user)
    await user.click(findButton())

    expect(findButton()).toHaveTextContent('Working…')
    expect(findButton()).toBeDisabled()
    expect(box()).toBeDisabled()
    expect(uploadButton()).toBeDisabled()
    expect(screen.getByText('Finding questions…')).toBeInTheDocument()
    await waitFor(() => expect(held).toHaveLength(1))
    held[0]()

    expect(await screen.findByRole('button', { name: 'Save 3 as drafts' })).toBeEnabled()
    expect(sent(api, find)[0].body).toEqual({ text: paper, from: 'typed' })
    expect(document.body).toHaveTextContent('3 questions found·2 with answers· Typed or pasted text')
    expect(document.body).toHaveTextContent(
      'Answer key found: 2 answers matched. 1 answer in the key didn’t match a question: 7.',
    )
    expect(screen.getByRole('heading', { name: 'Test I. Multiple Choice' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Test II. True or False' })).toBeInTheDocument()

    const first = cardOf('Which part of the cell controls its activities?')
    expect(first).toHaveTextContent('#1Objective · MC or ID')
    expect(first).toHaveTextContent('AnswerNucleus · from the answer key')
    expect(first).toHaveTextContent('Wrong optionsCell wall · Cytoplasm · Vacuole')
    const second = cardOf('Which organelle is the powerhouse of the cell?')
    expect(second).toHaveTextContent('Had 4 wrong options, kept 3')
    expect(second).toHaveTextContent('marked with * in the text')
    const third = cardOf('Plant cells have a cell wall.')
    expect(third).toHaveTextContent('True or falseAdd the answer')
    expect(third).toHaveTextContent('No answer yet')
    expect(third).not.toHaveTextContent('AnswerTrue')

    expect(screen.getByRole('heading', { name: 'Skipped items 1' })).toBeInTheDocument()
    expect(document.body).toHaveTextContent('Matching type isn’t supported yet#1 · Robert Hooke')
  })

  it('shows enumeration items, a paper with no key, and one with too many questions', async () => {
    const result = anImport({
      questions: [
        {
          ...anImport().questions[0],
          format: 'enumeration',
          prompt: 'Name two parts of a cell.',
          answer: 'Nucleus; Vacuole',
          items: ['Nucleus', 'Vacuole'],
          wrongOptions: [],
          answerFrom: 'inline',
        },
      ],
      skipped: [],
      stats: {
        found: 1,
        withAnswers: 1,
        keyFound: false,
        keyEntries: 0,
        keyUnmatched: [],
        missingNumbers: [],
        looseChoicesAfter: [],
        truncated: true,
      },
    })
    await findThem({ [find]: found(result) })

    expect(document.body).toHaveTextContent('1 question found·1 with an answer')
    expect(document.body).toHaveTextContent('ItemsNucleus · Vacuole · written with the question')
    expect(screen.getByText(/^No answer key found\./)).toBeInTheDocument()
    expect(screen.getByText('Only the first 1 questions were kept. Import the rest separately.')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /Skipped items/ })).not.toBeInTheDocument()
  })

  it.each([
    [[4], 'Number 4 wasn’t found. Look in your text just before number 5.'],
    [[4, 9], 'Numbers 4, 9 weren’t found. Look in your text just before numbers 5, 10.'],
  ])('says which numbers it couldn’t find: %j', async (missingNumbers, message) => {
    const result = anImport()
    await findThem({ [find]: found({ ...result, stats: { ...result.stats, missingNumbers } }) })

    expect(screen.getByText(message)).toBeInTheDocument()
  })

  it.each([
    [[3], /^Some choices after number 3 aren’t linked to a question. A question number there/],
    [[3, 9], /^Some choices after numbers 3, 9 aren’t linked to a question. Question numbers there/],
  ])('says where choices belong to no question: %j', async (looseChoicesAfter, message) => {
    const result = anImport()
    await findThem({ [find]: found({ ...result, stats: { ...result.stats, looseChoicesAfter } }) })

    expect(screen.getByText(message)).toBeInTheDocument()
  })

  it('saves the ticked questions as drafts', async () => {
    const { api, user, router } = await findThem({ [save]: { status: 201, body: { created: 2 } } })

    await user.click(screen.getByRole('checkbox', { name: 'Plant cells have a cell wall.' }))
    await user.click(screen.getByRole('button', { name: 'Save 2 as drafts' }))

    expect(await screen.findByText('2 drafts added. Review them, then mark them Ready.')).toBeInTheDocument()
    expect(sent(api, save)[0].body).toEqual({ indexes: [0, 1] })
    expect(router.state.location.search).toBe('?filter=draft')
  })

  it('says when the text changed since, and goes back to the box', async () => {
    const { user } = await findThem()
    const stale = /^The text changed since these were found\./
    expect(screen.queryByText(stale)).not.toBeInTheDocument()

    await user.type(box(), ' more')

    expect(screen.getByText(stale)).toBeInTheDocument()
    expect(findButton()).toHaveTextContent('Find questions again')
    await user.click(screen.getByRole('button', { name: 'Fix the text and find again' }))
    expect(box()).toHaveFocus()
  })

  it.each([
    [problem(422, 'no_questions_found'), /numbered questions|number/i],
    [problem(400, 'validation_failed', { text: ['text_too_short'] }), /Type or paste the test questions first/],
    [problem(500), /./],
  ])('shows why the server turned the text down', async (reply, message) => {
    const { user } = await open({ [find]: reply })

    await type(user)
    await user.click(findButton())

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(screen.queryByRole('button', { name: /as drafts/ })).not.toBeInTheDocument()
  })
})

describe('the upload popup', () => {
  it('opens on a drop zone, and closes back to its button', async () => {
    const { user } = await open()

    await user.click(uploadButton())

    expect(within(popup()).getByRole('heading', { name: 'Upload a file or photos' })).toHaveFocus()
    expect(popupButton('Choose files')).toHaveAccessibleDescription(
      'One .txt, .md, .pdf or .docx file up to 10 MB, or up to 10 photos of printed pages (JPG, PNG, WebP). Have the test as a Word file or a PDF with selectable text? Add that instead: it reads far more accurately than a photo.',
    )
    expect(popup().querySelector('input[type=file]')).toHaveAttribute('accept', '.txt,.md,.pdf,.docx,image/jpeg,image/png,image/webp')
    expect(popup().querySelector('input[type=file]')).toHaveAttribute('multiple')
    expect(addButton()).toBeDisabled()
    await user.click(within(popup()).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(uploadButton()).toHaveFocus()
    expect(box()).toHaveValue('')
  })

  const big = new File(['x'], 'big.pdf')
  Object.defineProperty(big, 'size', { value: 10 * 1024 * 1024 + 1 })

  it.each([
    [
      [new File(['x'], 'photo.heic', { type: 'image/heic' })],
      'SmartMock reads .txt, .md, .pdf, .docx files and JPG, PNG or WebP photos. photo.heic isn’t one of them.',
    ],
    [[science, new File(['x'], 'page.jpg')], 'Add one file, or photos, not both at once.'],
    [[science, word], 'Add one file at a time.'],
    [[big], 'big.pdf is 10.1 MB. The limit is 10 MB.'],
  ])('turns files down before reading them', async (files, message) => {
    const { api, user } = await open()
    await user.click(uploadButton())

    choose(...files)

    expect(within(popup()).getByRole('alert')).toHaveTextContent(message)
    expect(addButton()).toBeDisabled()
    expect(sent(api, read)).toHaveLength(0)
  })

  it('reads a text file here and puts it in the box', async () => {
    const { api, user } = await open()
    await user.click(uploadButton())

    choose(science)

    const preview = await within(popup()).findByRole('region', { name: 'Preview of science.txt' })
    expect(preview.textContent).toBe(paper)
    expect(popup()).toHaveTextContent('Text file · 1 KB')
    await user.click(addButton())

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(box()).toHaveValue(paper)
    expect(box()).toHaveFocus()
    expect(box().selectionStart).toBe(0)
    expect(screen.getByText(/^Copied from science\.txt\./)).toHaveTextContent(
      'Copied from science.txt. Answers that were bold, underlined or highlighted start with *. Check the text, then find the questions.',
    )
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
    expect(sent(api, read)).toHaveLength(0)
  })

  it('shows only the first 40 lines', async () => {
    const lines = Array.from({ length: 50 }, (_, i) => `line ${i + 1}`).join('\n')
    const { user } = await open()
    await user.click(uploadButton())

    choose(new File([lines], 'long.md'))

    const preview = await within(popup()).findByRole('region')
    expect(preview.textContent).toMatch(/line 40\n…$/)
  })

  it('sends a Word file to be read, and sends the file’s name with its text', async () => {
    const text = '1. What is the main source of energy of the body, would you say?\nCarbohydrates'
    const { api, user } = await open({ [read]: fileText(text, true) })

    await addFile(user, word)
    await user.click(findButton())
    await screen.findByRole('button', { name: /as drafts/ })

    const upload = sent(api, read)[0].body as FormData
    expect((upload.get('file') as File).name).toBe('health.docx')
    expect(screen.getByText(/^Copied from health\.docx\./)).toHaveTextContent(
      'Copied from health.docx. Check the text, then find the questions. The file was long, so only the first part is in the box.',
    )
    expect(sent(api, find)[0].body).toEqual({ text, from: 'file', label: 'health.docx' })
    expect(document.body).toHaveTextContent('· health.docx')
  })

  it('says a PDF’s text is what goes in the box', async () => {
    const { user } = await open()
    await user.click(uploadButton())

    choose(new File(['%PDF-'], 'quiz.pdf'))

    await within(popup()).findByRole('region', { name: 'Preview of quiz.pdf' })
    expect(popup()).toHaveTextContent('The text of these pages goes into the box, where you can check it.')
  })

  it.each([
    ['scan.pdf', problem(422, 'no_text_found'), 'This PDF is a scan, so it has no text to copy.'],
    ['empty.docx', problem(422, 'no_text_found'), 'There’s no text in this file.'],
    ['broken.docx', problem(422, 'file_unreadable'), /./],
    ['fake.docx', problem(400, 'validation_failed', { file: ['file_type'] }), /./],
  ])('says why %s couldn’t be read', async (name, reply, message) => {
    const { user } = await open({ [read]: reply })
    await user.click(uploadButton())

    choose(new File(['x'], name))

    expect(await within(popup()).findByRole('alert')).toHaveTextContent(message)
    expect(addButton()).toBeDisabled()
    await user.click(within(popup()).getByRole('button', { name: 'Remove' }))
    expect(within(popup()).queryByRole('alert')).not.toBeInTheDocument()
    expect(within(popup()).getByRole('button', { name: 'Choose files' })).toBeInTheDocument()
  })

  it('lets go of an answer about a file that’s been removed', async () => {
    const { user } = await open()
    const held = hold(read)
    await user.click(uploadButton())
    choose(word)
    expect(await within(popup()).findByText('Reading health.docx…')).toBeInTheDocument()
    expect(addButton()).toBeDisabled()
    await waitFor(() => expect(held).toHaveLength(1))

    await user.click(within(popup()).getByRole('button', { name: 'Remove' }))
    choose(science)
    await within(popup()).findByRole('region', { name: 'Preview of science.txt' })
    held[0]()
    await new Promise((done) => setTimeout(done, 20))

    expect(within(popup()).getByRole('region')).toHaveAccessibleName('Preview of science.txt')
  })

  it('brings back what a file replaced, once', async () => {
    const { user } = await open({ [read]: fileText('1. From the Word file?') })
    await type(user, 'what I typed myself')

    await addFile(user, word)
    expect(box()).toHaveValue('1. From the Word file?')
    await user.click(screen.getByRole('button', { name: 'Undo' }))

    expect(box()).toHaveValue('what I typed myself')
    expect(screen.queryByText(/^Copied from/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
  })

  it('forgets the file once the box is emptied', async () => {
    const { api, user } = await open()
    await addFile(user, science)

    await user.clear(box())
    expect(screen.queryByText(/^Copied from/)).not.toBeInTheDocument()
    await type(user)
    await user.click(findButton())

    await screen.findByRole('button', { name: /as drafts/ })
    expect(sent(api, find)[0].body).toEqual({ text: paper, from: 'typed' })
  })

  it('opens with the files dropped on the box', async () => {
    await open()

    fireEvent.dragOver(box(), drag([science]))
    expect(screen.getByText('Drop to upload')).toBeInTheDocument()
    fireEvent.drop(box(), drag([science]))

    expect(screen.queryByText('Drop to upload')).not.toBeInTheDocument()
    expect(await within(popup()).findByRole('region', { name: 'Preview of science.txt' })).toBeInTheDocument()
  })

  it('leaves dragged text to the browser', async () => {
    await open()

    const allowed = fireEvent.dragOver(box(), { dataTransfer: { types: ['text/plain'], files: [] } })

    expect(allowed).toBe(true)
    expect(screen.queryByText('Drop to upload')).not.toBeInTheDocument()
  })

  it('takes files dropped anywhere on it', async () => {
    const { user } = await open()
    await user.click(uploadButton())

    fireEvent.dragOver(popup(), drag([science]))
    expect(popup()).toHaveTextContent('Drop to add')
    fireEvent.drop(popup(), drag([science]))

    expect(await within(popup()).findByRole('region', { name: 'Preview of science.txt' })).toBeInTheDocument()
  })
})
