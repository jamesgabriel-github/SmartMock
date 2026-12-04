/* A .txt or .md file for the import box, read in the browser with the checks the server makes on the other
   types (BoxFile, FileTypes and PlainText in the API): what's inside it, its encoding, and the box's limit. */
import { MAX_TEXT_CHARS } from '../Generate/checkSource'

export type BoxText = { text: string; truncated: boolean }

export type ReadOutcome = BoxText | { code: 'file_type' | 'file_unreadable' | 'no_text_found' }

export const extensionOf = (name: string) => /\.[^.]*$/.exec(name)?.[0].toLowerCase() ?? ''

/** Files the browser reads itself. A .docx or PDF goes to the server. */
export const isPlainFile = (name: string) => ['.txt', '.md'].includes(extensionOf(name))

const startsWith = (bytes: Uint8Array, mark: number[]) => mark.every((byte, i) => bytes[i] === byte)

const utf16 = (bytes: Uint8Array) =>
  startsWith(bytes, [0xff, 0xfe]) ? 'utf-16le' : startsWith(bytes, [0xfe, 0xff]) ? 'utf-16be' : null

/** Whether the content is text, whatever the name says. */
function looksLikeText(bytes: Uint8Array) {
  // UTF-16 has zero bytes all through it, and says what it is at the start.
  if (utf16(bytes)) return true
  // "%PDF-" and a zip's first bytes.
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d]) || startsWith(bytes, [0x50, 0x4b, 0x03, 0x04])) return false

  // Pictures and programs are full of control bytes; notes hold next to none.
  let controls = 0
  for (const byte of bytes) {
    if (byte === 0) return false
    if (byte < 0x20 && (byte < 0x09 || byte > 0x0d)) controls++
  }
  return controls <= Math.floor(bytes.length / 100)
}

/** UTF-8 or UTF-16, and otherwise Windows-1252, which older Windows editors save. A mark at the start goes. */
function decode(bytes: Uint8Array) {
  const marked = utf16(bytes)
  if (marked) return new TextDecoder(marked).decode(bytes)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

/** Cut at the end of a line when it's longer than the box holds. */
export function cutForBox(text: string, limit = MAX_TEXT_CHARS): BoxText {
  if (text.length <= limit) return { text, truncated: false }

  let end = text.lastIndexOf('\n', limit)
  if (end <= 0) {
    // One enormous line: at the end of a word, and never between the two halves of a character.
    end = text.lastIndexOf(' ', limit)
    if (end < limit / 2) end = /[\ud800-\udbff]/.test(text.charAt(limit - 1)) ? limit - 1 : limit
  }
  return { text: text.slice(0, end).trimEnd(), truncated: true }
}

export async function readPlainFile(file: File): Promise<ReadOutcome> {
  let bytes: Uint8Array
  try {
    bytes = new Uint8Array(await file.arrayBuffer())
  } catch {
    return { code: 'file_unreadable' }
  }
  if (!looksLikeText(bytes)) return { code: 'file_type' }

  const text = decode(bytes)
    .replace(/\r\n|[\r\f\u0085\u2028\u2029]/g, '\n')
    .replaceAll('\0', '')
  const box = cutForBox(text)

  return /\p{L}/u.test(box.text) ? box : { code: 'no_text_found' }
}
