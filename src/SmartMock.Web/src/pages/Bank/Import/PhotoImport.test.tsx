/* Photos and scanned PDFs in Import a test. jsdom has no canvas or workers, so Tesseract, pdf.js and the
   drawing of a photo are pretended; everything between them and the box is real. */
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { problem } from '../../../test/app'
import {
  addButton,
  box,
  choose,
  drag,
  fileText,
  find,
  findButton,
  open,
  paper,
  popup,
  popupButton,
  read,
  sent,
  type,
  uploadButton,
  type App,
} from '../../../test/importTab'
import type { Ocr } from './reading/ocr'
import type { Pdf } from './reading/pdf'

const fake = vi.hoisted(() => ({ start: vi.fn(), photo: vi.fn(), openPdf: vi.fn() }))
vi.mock('./reading/ocr', () => ({ startOcr: fake.start }))
vi.mock('./reading/pdf', () => ({ openPdf: fake.openPdf }))
vi.mock('./reading/images', async (real) => ({ ...(await real<object>()), photoCanvas: fake.photo }))

/** A page that "says" some words. */
function page(words: string) {
  const canvas = document.createElement('canvas')
  canvas.dataset.words = words
  return canvas
}

type Read = (canvas: HTMLCanvasElement, onProgress: (share: number) => void) => Promise<string>

const wordsOn: Read = async (canvas) => canvas.dataset.words!

/** A reader that finds print of this height on every page, or can't tell. */
function reader(readPage: Read = wordsOn, letterHeight: number | null = null) {
  const read = vi.fn<Ocr['read']>(async (canvas, onProgress) => ({
    text: await readPage(canvas, onProgress),
    letterHeight,
  }))
  return { read, close: vi.fn() }
}

const reading = (text: string) => ({ text, letterHeight: null })

function aPdf({ pages = 2, text = false } = {}) {
  return {
    pages,
    hasText: vi.fn(async () => text),
    draw: vi.fn<Pdf['draw']>(async (n) => page(`Scanned page ${n}`)),
    close: vi.fn(),
  }
}

/** A promise and the way to settle it. */
function later<T>() {
  let give!: (value: T) => void
  let fail!: (error: Error) => void
  const promise = new Promise<T>((resolve, reject) => {
    give = resolve
    fail = reject
  })
  return { promise, give, fail }
}

let ocr: ReturnType<typeof reader>

beforeEach(() => {
  vi.resetAllMocks()
  ocr = reader()
  fake.start.mockImplementation(async () => ocr)
  fake.photo.mockImplementation(async (file: File, turn: number) => page(`${file.name} turned ${turn}`))
  fake.openPdf.mockImplementation(async () => aPdf())
})

const photo = (name: string, type = 'image/jpeg') => new File(['x'], name, { type })
const one = photo('one.jpg')
const two = photo('two.png', 'image/png')
const scan = new File(['%PDF-'], 'math.pdf', { type: 'application/pdf' })

async function openPopup(replies: Parameters<typeof open>[0] = {}) {
  const app = await open(replies)
  await app.user.click(uploadButton())
  return app
}

async function withPhotos(...files: File[]) {
  const app = await openPopup()
  choose(...files)
  return app
}

const pictures = () => within(popup()).queryAllByRole('img', { name: /^Photo \d+$/ })
const alert = () => within(popup()).getByRole('alert')
const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
const noUpload = (api: App['api']) => expect(sent(api, read)).toHaveLength(0)
const betterSource =
  'Have the test as a Word file or a PDF with selectable text? Add that instead: it reads far more accurately than a photo.'

describe('photos in the upload popup', () => {
  it('points to a better source before anything is added, with photos and with a scan', async () => {
    await openPopup()
    expect(popupButton('Choose files')).toHaveAccessibleDescription(expect.stringContaining(betterSource))

    choose(one)
    expect(popup()).toHaveTextContent(betterSource)

    choose(scan)
    await within(popup()).findByText(/^This PDF is a scan/)
    expect(popup()).toHaveTextContent(betterSource)
  })

  it('shows them numbered, with what can be done to each', async () => {
    const { api } = await withPhotos(one, two)

    expect(pictures()).toHaveLength(2)
    expect(popup()).toHaveTextContent('One page per photo, in order.')
    expect(popup()).toHaveTextContent('A copy sent through a chat app is often too small.')
    expect(popup()).toHaveTextContent('Photos and scanned pages are read on this device and never uploaded.')
    expect(popupButton('Move photo 1 up')).toBeDisabled()
    expect(popupButton('Move photo 2 down')).toBeDisabled()
    expect(popupButton('Read 2 photos')).toBeEnabled()
    expect(fake.start).not.toHaveBeenCalled()
    noUpload(api)
  })

  it('reads them in the order and turned as the user left them', async () => {
    const { api, user } = await withPhotos(one, two)

    await user.click(popupButton('Rotate photo 1'))
    await user.click(popupButton('Move photo 1 down'))
    // At the end now, so the focus goes to the way back.
    expect(popupButton('Move photo 2 up')).toHaveFocus()
    await user.click(popupButton('Read 2 photos'))
    await closed()

    expect(box()).toHaveValue('two.png turned 0\n\none.jpg turned 90')
    expect(box()).toHaveFocus()
    expect(screen.getByText(/^Read from/)).toHaveTextContent(
      'Read from 2 photos. Photos can be misread: check the question numbers, the letters of the choices, the answer key and any math signs, such as ÷, √ and fractions.',
    )
    expect(ocr.close).toHaveBeenCalled()
    noUpload(api)
  })

  it('removes one, and goes back to the drop zone when none is left', async () => {
    const { user } = await withPhotos(one)

    expect(popupButton('Read 1 photo')).toBeEnabled()
    await user.click(popupButton('Remove photo 1'))

    expect(pictures()).toHaveLength(0)
    expect(popupButton('Choose files')).toBeInTheDocument()
    expect(addButton()).toBeDisabled()
  })

  it('adds more, up to the limit', async () => {
    await withPhotos(...Array.from({ length: 9 }, (_, i) => photo(`${i}.jpg`)))

    expect(popupButton('+ Add more')).toBeInTheDocument()
    choose(one, two)
    expect(alert()).toHaveTextContent('Use up to 10 photos at a time.')
    expect(pictures()).toHaveLength(9)
    choose(one)

    expect(pictures()).toHaveLength(10)
    expect(within(popup()).queryByRole('alert')).not.toBeInTheDocument()
    expect(within(popup()).queryByRole('button', { name: '+ Add more' })).not.toBeInTheDocument()
  })

  it('turns down a photo that’s too big', async () => {
    const huge = photo('huge.jpg')
    Object.defineProperty(huge, 'size', { value: 10 * 1024 * 1024 + 1 })
    await withPhotos(huge)

    expect(alert()).toHaveTextContent('huge.jpg is 10.1 MB. The limit is 10 MB per photo.')
    expect(pictures()).toHaveLength(0)
  })

  it('holds photos or one document, whichever was added last', async () => {
    await withPhotos(one)

    choose(new File([paper], 'science.txt'))
    await within(popup()).findByRole('region', { name: 'Preview of science.txt' })
    expect(pictures()).toHaveLength(0)

    choose(two)
    expect(pictures()).toHaveLength(1)
    expect(within(popup()).queryByRole('region')).not.toBeInTheDocument()
    expect(popupButton('Read 1 photo')).toBeEnabled()
  })

  it('opens with photos dropped on the box', async () => {
    await open()

    fireEvent.drop(box(), drag([one, two]))

    expect(pictures()).toHaveLength(2)
  })
})

describe('reading photos', () => {
  it('shows how far it has got, and can’t be closed meanwhile', async () => {
    const starting = later<Ocr>()
    const first = later<string>()
    let report: (share: number) => void = () => {}
    fake.start.mockImplementation(() => starting.promise)
    const { user } = await withPhotos(one, two)

    await user.click(popupButton('Read 2 photos'))

    expect(popup()).toHaveTextContent('Getting the reader ready…')
    expect(within(popup()).queryByRole('button', { name: /^(Read|Rotate|Remove|\+ Add)/ })).not.toBeInTheDocument()
    expect(popupButton('Close')).toBeDisabled()
    expect(fireEvent.keyDown(popup(), { key: 'Escape' })).toBe(false)
    expect(fireEvent(popup(), new Event('cancel', { cancelable: true }))).toBe(false)
    fireEvent.pointerDown(popup())
    fireEvent.click(popup())
    // Even if the browser closes it anyway.
    await act(async () => (popup() as HTMLDialogElement).close())
    expect(popup()).toHaveAttribute('open')
    // Dropped files wait.
    fireEvent.drop(popup(), drag([photo('three.jpg')]))

    ocr = reader((_, progress) => {
      report = progress
      return first.promise
    })
    await act(async () => starting.give(ocr))
    expect(popup()).toHaveTextContent('Reading photo 1 of 2…')
    act(() => report(0.5))
    // Half of the first photo's share is kept for a second reading.
    expect(within(popup()).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '13')
    expect(pictures()).toHaveLength(2)

    ocr.read.mockImplementation(async () => reading('the second page'))
    await act(async () => first.give('the first page'))
    await closed()
    expect(box()).toHaveValue('the first page\n\nthe second page')
  })

  it('reads a photo with small print again, drawn bigger', async () => {
    ocr = reader(wordsOn, 10)
    fake.photo.mockImplementation(async (_, __, longEdge?: number) => page(longEdge ? 'read well' : 'ts, misread'))
    const { user } = await withPhotos(one)

    await user.click(popupButton('Read 1 photo'))
    await closed()

    // The pretend canvas is 300 wide, so letters 10 high call for 960.
    expect(fake.photo.mock.calls.map((call) => call[2])).toEqual([undefined, 960])
    expect(box()).toHaveValue('read well')
  })

  it('reads a photo once when its print is big enough', async () => {
    ocr = reader(wordsOn, 40)
    const { user } = await withPhotos(one)

    await user.click(popupButton('Read 1 photo'))
    await closed()

    expect(ocr.read).toHaveBeenCalledTimes(1)
  })

  it('keeps the first reading when the bigger picture can’t be drawn', async () => {
    ocr = reader(wordsOn, 10)
    fake.photo.mockImplementation(async (_, __, longEdge?: number) => {
      if (longEdge) throw new Error('out of memory')
      return page('the first reading')
    })
    const { user } = await withPhotos(one)

    await user.click(popupButton('Read 1 photo'))
    await closed()

    expect(box()).toHaveValue('the first reading')
  })

  it('stops on Cancel and keeps the photos', async () => {
    const first = later<string>()
    ocr = reader(() => first.promise)
    const { user } = await withPhotos(one)
    await user.click(popupButton('Read 1 photo'))
    await waitFor(() => expect(ocr.read).toHaveBeenCalled())

    await user.click(popupButton('Cancel'))

    expect(pictures()).toHaveLength(1)
    expect(popupButton('Read 1 photo')).toBeEnabled()
    await waitFor(() => expect(ocr.close).toHaveBeenCalled())
    await act(async () => first.give('too late'))
    expect(popup()).toBeInTheDocument()
    expect(box()).toHaveValue('')
  })

  it('stops a reader that was still starting when it was cancelled', async () => {
    const starting = later<Ocr>()
    fake.start.mockImplementation(() => starting.promise)
    const { user } = await withPhotos(one)
    await user.click(popupButton('Read 1 photo'))

    await user.click(popupButton('Cancel'))
    await act(async () => starting.give(ocr))

    expect(ocr.close).toHaveBeenCalled()
    expect(ocr.read).not.toHaveBeenCalled()
  })

  it('stops when the page is left', async () => {
    ocr = reader(() => new Promise<string>(() => {}))
    const { user, router } = await withPhotos(one)
    await user.click(popupButton('Read 1 photo'))
    await waitFor(() => expect(ocr.read).toHaveBeenCalled())

    await act(() => router.navigate('/banks'))

    await waitFor(() => expect(ocr.close).toHaveBeenCalled())
  })

  it.each([
    [
      'the reader won’t start',
      () => fake.start.mockRejectedValue(new Error('offline')),
      'The photo reader couldn’t start. Check your connection and try again.',
    ],
    [
      'a photo won’t open',
      () => fake.photo.mockRejectedValue(new Error('not a picture')),
      'one.jpg isn’t a JPG, PNG or WebP picture.',
    ],
    [
      'there are no words',
      () => (ocr = reader(async () => ' 12 \n')),
      'We couldn’t read any text in these photos. Try brighter, straighter photos.',
    ],
    [
      'reading fails',
      () => (ocr = reader(() => Promise.reject(new Error('crashed')))),
      'We couldn’t read any text in these photos. Try brighter, straighter photos.',
    ],
  ])('says so when %s, and keeps the photos', async (_, arrange, message) => {
    arrange()
    const { user } = await withPhotos(one)

    await user.click(popupButton('Read 1 photo'))

    expect(await within(popup()).findByRole('alert')).toHaveTextContent(message)
    expect(pictures()).toHaveLength(1)
    expect(popupButton('Read 1 photo')).toBeEnabled()
    expect(popupButton('Close')).toBeEnabled()
  })

  it('sends only the text, as from photos', async () => {
    ocr = reader(async () => paper)
    const { api, user } = await withPhotos(one)
    await user.click(popupButton('Read 1 photo'))
    await closed()

    await user.type(box(), ' fixed')
    await user.click(findButton())
    await screen.findByRole('button', { name: /as drafts/ })

    expect(sent(api, find)[0].body).toEqual({ text: `${paper} fixed`, from: 'photos', label: '1 photo' })
    expect(document.body).toHaveTextContent('· 1 photo')
    expect(api.calls.some((call) => call.body instanceof FormData)).toBe(false)
  })

  it('can be undone', async () => {
    const { api, user } = await open()
    await type(user, 'what I typed myself')
    await user.click(uploadButton())
    choose(one)
    await user.click(popupButton('Read 1 photo'))
    await closed()

    await user.click(screen.getByRole('button', { name: 'Undo' }))

    expect(box()).toHaveValue('what I typed myself')
    expect(screen.queryByText(/^Read from/)).not.toBeInTheDocument()
    await type(user, ' and a few more words so that it is long enough')
    await user.click(findButton())
    await waitFor(() => expect(sent(api, find)).toHaveLength(1))
    expect(sent(api, find)[0].body).toMatchObject({ from: 'typed' })
  })
})

describe('a PDF in the upload popup', () => {
  it('shows the pages of one with text, and has the server read it', async () => {
    const pdf = aPdf({ pages: 12, text: true })
    fake.openPdf.mockImplementation(async () => pdf)
    const { api, user } = await openPopup()

    choose(scan)

    await waitFor(() => expect(addButton()).toBeEnabled())
    expect(popup()).toHaveTextContent('PDF · 1 KB · 12 pages')
    expect(within(popup()).getAllByRole('img', { name: /^Page \d+$/ })).toHaveLength(10)
    expect(popup()).toHaveTextContent('The text of these pages goes into the box, where you can check it.')
    expect(within(popup()).queryByRole('region')).not.toBeInTheDocument()
    expect(popup()).not.toHaveTextContent('never uploaded')
    expect(sent(api, read)).toHaveLength(1)
    await user.click(addButton())

    expect(box()).toHaveValue(paper)
    expect(screen.getByText(/^Copied from math\.pdf\./)).toBeInTheDocument()
    expect(pdf.close).toHaveBeenCalled()
  })

  it('never uploads a scan, and reads its first pages here', async () => {
    const pdf = aPdf({ pages: 12 })
    fake.openPdf.mockImplementation(async () => pdf)
    const { api, user } = await openPopup()

    choose(scan)

    expect(await within(popup()).findByText(/^This PDF is a scan/)).toHaveTextContent(
      'This PDF is a scan, so it has no text to copy. SmartMock can read its pages on this device instead (up to 10 pages).',
    )
    expect(popup()).toHaveTextContent('Photos and scanned pages are read on this device and never uploaded.')
    expect(popup()).not.toHaveTextContent('The text of these pages goes into the box')
    await user.click(popupButton('Read 10 pages'))
    await closed()

    noUpload(api)
    expect(pdf.draw).toHaveBeenCalledWith(10, 2000)
    expect(pdf.draw).not.toHaveBeenCalledWith(11, 2000)
    expect(box().value).toMatch(/^Scanned page 1\n\nScanned page 2\n[\s\S]*Scanned page 10$/)
    expect(screen.getByText(/^Read from/)).toHaveTextContent(
      'Read from math.pdf (scanned). Photos can be misread: check the question numbers, the letters of the choices, the answer key and any math signs, such as ÷, √ and fractions. Only the first 10 pages were read.',
    )
    await user.click(findButton())
    await screen.findByRole('button', { name: /as drafts/ })
    expect(sent(api, find)[0].body).toMatchObject({ from: 'photos', label: 'math.pdf (scanned)' })
  })

  it('draws a scanned page bigger when its print is small', async () => {
    const pdf = aPdf({ pages: 1 })
    fake.openPdf.mockImplementation(async () => pdf)
    ocr = reader(wordsOn, 20)
    const { user } = await openPopup()
    choose(scan)
    await within(popup()).findByText(/^This PDF is a scan/)
    // Leaving out the popup's own thumbnail.
    pdf.draw.mockClear()

    await user.click(popupButton('Read 1 page'))
    await closed()

    // From the pretend canvas, 300 wide.
    expect(pdf.draw.mock.calls).toEqual([
      [1, 2000],
      [1, 480],
    ])
  })

  it('says it’s reading pages, and says nothing of a limit that wasn’t reached', async () => {
    const first = later<string>()
    ocr = reader(() => first.promise)
    const { user } = await openPopup()
    choose(scan)
    await within(popup()).findByText(/^This PDF is a scan/)

    await user.click(popupButton('Read 2 pages'))

    expect(await within(popup()).findByText('Reading page 1 of 2…')).toBeInTheDocument()
    expect(within(popup()).queryByRole('button', { name: /^(Change|Remove)$/ })).not.toBeInTheDocument()
    ocr.read.mockImplementation(async () => reading('more words'))
    await act(async () => first.give('some words'))
    await closed()
    expect(screen.getByText(/^Read from/)).not.toHaveTextContent('Only the first')
  })

  it('offers to read the pages of a scan the server found', async () => {
    fake.openPdf.mockImplementation(async () => aPdf({ pages: 1, text: true }))
    await openPopup({ [read]: problem(422, 'no_text_found') })

    choose(scan)

    expect(await within(popup()).findByText(/^This PDF is a scan/)).toBeInTheDocument()
    expect(popupButton('Read 1 page')).toBeEnabled()
    expect(within(popup()).queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows the text of a PDF it can’t open itself, if the server can', async () => {
    fake.openPdf.mockRejectedValue(new Error('no'))
    await openPopup({ [read]: fileText('the text of it') })

    choose(scan)

    expect(await within(popup()).findByRole('region', { name: 'Preview of math.pdf' })).toHaveTextContent('the text of it')
  })

  it('lets a PDF go when it’s removed, or when the popup closes', async () => {
    const first = aPdf()
    const second = aPdf()
    fake.openPdf.mockImplementationOnce(async () => first).mockImplementationOnce(async () => second)
    const { user } = await openPopup()
    choose(scan)
    await within(popup()).findByText(/^This PDF is a scan/)

    await user.click(popupButton('Remove'))
    expect(first.close).toHaveBeenCalled()
    choose(scan)
    await within(popup()).findByText(/^This PDF is a scan/)
    await user.click(popupButton('Cancel'))

    expect(second.close).toHaveBeenCalled()
  })

  it('lets go of one that opens after it was replaced', async () => {
    const opening = later<Pdf>()
    fake.openPdf.mockImplementation(() => opening.promise)
    const slow = aPdf()
    const { api } = await openPopup()
    choose(scan)

    choose(one)
    await act(async () => opening.give(slow))

    expect(slow.close).toHaveBeenCalled()
    expect(pictures()).toHaveLength(1)
    expect(popup()).not.toHaveTextContent('math.pdf')
    noUpload(api)
  })
})
